package com.example.avatar.web

import com.example.avatar.pet.Ledge
import com.example.avatar.pet.LedgeKind
import com.example.avatar.pet.Neighbor
import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetBody
import com.example.avatar.pet.PetJump
import com.example.avatar.pet.PetKind
import com.example.avatar.pet.PetPlan
import com.example.avatar.pet.PetSpot
import com.example.avatar.pet.PetStride
import com.example.avatar.pet.PetWay
import com.example.avatar.pet.Surroundings
import com.example.avatar.pet.creptAt
import com.example.avatar.pose.PetGaze
import kotlin.coroutines.resume
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.sqrt
import kotlinx.coroutines.CancellableContinuation
import kotlinx.coroutines.suspendCancellableCoroutine

private const val HANGING_PAWS = 0.1f

/** Pets don't look at others that are more than so many of their own lengths away. */
private const val FAR_AWAY = 7f

/** How fast a falling cat speeds up, in its lengths per second per second. */
private const val GRAVITY = 26f

/** On anything narrower than this many lengths a pet can stand, but not hide behind it. */
private const val WIDE = 1.5f

/** So much air a pet needs above a ledge, in its lengths. Its ears may touch what is above. */
private const val TALL = 0.72f

/** What a pet moves along with while the page is scrolled. */
internal enum class Anchor { PAGE, FLOOR, TOP }

/**
 * Moves one pet over a web page. It does what PetWalker does for the windows of the Android app.
 *
 * @param size how wide the picture of the pet is, in pixels.
 */
internal class PageWalker(
    val id: Long, private val kind: PetKind, val size: Float, private val pack: PagePack, val gaze: PetGaze
) : PetBody
{
    private class Motion(
        val from: Long, val millis: Long, val step: (Float) -> Unit, val end: CancellableContinuation<Unit>
    )

    private val sight = pack.sight
    private val unit = size / PICTURE_WIDTH
    private var motion: Motion? = null
    private var stood: PetSpot? = null

    var anchor = Anchor.FLOOR
        private set

    /** Where the feet are. The height is measured from the [anchor]. */
    var x = 0f
        private set
    var y = 0f
        private set

    /** How far the pet is below the edge that it hides behind, in pixels. */
    val hidden: Float get() = sunk * unit
    private var sunk = 0f

    var shown = false
        private set

    private var feetY: Float
        get() = base(anchor) + y
        set(value)
        {
            y = value - base(anchor)
        }

    override val now: Long get() = clock()
    override val app: String get() = "page"

    override val around: Surroundings
        get() = Surroundings(
            app, sight.screen, unit, ledges(), place = pack.place, others = pack.othersThan(id)
        )

    override val spot: PetSpot? get() = stood?.let(::fresh)
    val floor: Ledge get() = sight.floorLedge

    override suspend fun look(): Surroundings = around

    /** Goes on with whatever moves this pet, up to this moment. */
    fun tick(time: Double)
    {
        val now = motion ?: return
        val done = ((time - now.from.toDouble()) / now.millis.toDouble()).toFloat()
        if (done < 1f) now.step(done.coerceAtLeast(0f))
        else
        {
            motion = null
            now.step(1f)
            now.end.resume(Unit)
        }
        pack.onMoved(this)
    }

    override fun stands(): Boolean
    {
        val old = stood ?: return false
        if (old.ledge.kind == LedgeKind.FLOOR) return true
        val still = sight.things.filter { old.x in it.left..it.right && abs(it.y - old.ledge.y) <= unit * 0.06f }
            .minByOrNull { abs(it.y - old.ledge.y) } ?: return false
        // Scrolled up to the top, there is no more room for it.
        if (still.y < sight.top + unit * 0.45f) return false
        // The floor takes along whatever comes down to it.
        if (still.y > sight.floor - 2)
        {
            stood = PetSpot(sight.floorLedge, old.x)
            attach(Anchor.FLOOR)
            y = 0f
            return true
        }
        stood = PetSpot(still.asLedge(), old.x)
        if (motion == null) feetY = still.y.toFloat()
        return true
    }

    override fun put(at: PetSpot)
    {
        val to = fresh(at)
        stood = to
        sunk = 0f
        anchor = anchorOf(to.ledge)
        x = to.x.toFloat()
        feetY = to.ledge.y.toFloat()
    }

    override fun show(visible: Boolean)
    {
        if (!visible)
        {
            stood = null
            sunk = 0f
        }
        shown = visible
    }

    fun asNeighbor(): Neighbor? = spot?.takeIf { shown && sunk == 0f }?.let { Neighbor(id, kind, it.x, it.ledge.y, unit) }

    /** Turns the eyes to [other], unless that one is too far away to matter. */
    fun look(other: PageWalker)
    {
        val up = feetY - other.feetY + other.kind.nose.up * other.unit - kind.nose.up * unit
        lookAt((other.x - x) / unit, up / unit)
    }

    /** Turns the eyes to a point in the window of the browser. */
    fun lookTo(pointX: Float, pointY: Float) =
        lookAt((pointX - x) / unit, (feetY - sight.top - pointY) / unit - kind.nose.up)

    private fun lookAt(across: Float, up: Float)
    {
        if (hypot(across, up) < FAR_AWAY) gaze.follow(across, up, now)
    }

    override fun greet(who: Neighbor): PetPlan? = pack.greet(id, who.id)

    /** The user took the pet off its feet. */
    fun lift()
    {
        stood = null
        sunk = 0f
        attach(Anchor.TOP)
    }

    /** Carries it to a place in the window. */
    fun carry(toX: Float, toY: Float)
    {
        x = toX.coerceIn(0f, sight.width.toFloat())
        y = toY.coerceIn(unit * 0.5f, (sight.floor - sight.top).toFloat())
    }

    override fun facing(to: PetSpot): Float
    {
        val distance = to.x - x
        return when
        {
            distance > unit / 4 -> 1f
            distance < -unit / 4 -> -1f
            else -> if (to.x > sight.width / 2) -0.5f else 0.5f
        }
    }

    override fun wayTo(to: PetSpot): PetWay = PetWay(abs(to.x - x) / unit, (feetY - fresh(to).ledge.y) / unit)

    override suspend fun go(to: PetSpot, action: PetAction, way: PetWay, millis: Long)
    {
        val startX = x
        val side = if (to.x < startX) -unit else unit
        if (action == PetAction.LEAP)
        {
            stood = null
            attach(anchorOf(to.ledge))
            val startY = y
            val endY = fresh(to).ledge.y - base(anchor)
            // The page may have moved a little since it looked where to jump. Nobody sees that on the way.
            val off = endY - (startY - unit * way.up)
            val jump = PetJump(way, kind.gravity)
            animate(millis) { done ->
                val now = jump.at(done * millis.toFloat() / 1000f)
                x = startX + side * now.across
                y = startY - unit * now.up + off * done
            }
        }
        else
        {
            val stride = if (action == PetAction.SIDLE) null else PetStride(kind.gait(action, way), way.across)
            animate(millis) { done ->
                x = if (stride == null) startX + (to.x - startX) * creptAt(done)
                else startX + side * stride.bodyAt(stride.roundAt(done * millis.toFloat() / 1000f))
                // It stands on something all the way, whatever that is by now.
                stood = stood?.let { PetSpot(it.ledge, x.roundToInt()) }
            }
            if (stood == null) return
            // The floor may have caught it on its way.
            val ledge = stood!!.ledge
            stood = PetSpot(ledge, to.x)
            x = to.x.toFloat()
            feetY = fresh(stood!!).ledge.y.toFloat()
            return
        }
        put(to)
    }

    override suspend fun sink(to: Float, millis: Long)
    {
        val start = sunk
        animate(millis) { done -> sunk = start + (to - start) * smooth(done) }
    }

    override suspend fun hang(x: Int, millis: Long)
    {
        stood = null
        anchor = Anchor.TOP
        this.x = x.toFloat()
        val end = (FEET - HANGING_PAWS) * size
        val start = end - unit * 1.1f
        if (millis == 0L) y = start else animate(millis) { done -> y = start + (end - start) * smooth(done) }
    }

    override fun landing(placed: Boolean): PetSpot? =
        around.landing(x.roundToInt(), minOf(feetY.roundToInt(), sight.floor), placed)

    override fun millisToFall(to: PetSpot?): Long =
        (sqrt(2 * abs(endOfFall(to) - feetY) / unit * kind.size / GRAVITY) * 1000).roundToLong()

    override suspend fun fall(to: PetSpot?, millis: Long)
    {
        stood = null
        // Whoever was hiding falls from where it is.
        feetY += hidden
        sunk = 0f
        val startX = x
        attach(if (to == null) Anchor.FLOOR else anchorOf(to.ledge))
        val startY = y
        val endY = endOfFall(to) - base(anchor)
        animate(millis) { done ->
            x = startX + ((to?.x?.toFloat() ?: startX) - startX) * done
            y = startY + (endY - startY) * done * done
        }
        if (to != null) put(to)
    }

    private fun endOfFall(to: PetSpot?): Float = to?.let { fresh(it).ledge.y.toFloat() } ?: (sight.floor + size)

    /** From now on it moves along with something else, but it stays where it is. */
    private fun attach(to: Anchor)
    {
        val at = feetY
        anchor = to
        feetY = at
    }

    private fun base(of: Anchor): Float = when (of)
    {
        Anchor.PAGE -> 0f
        Anchor.FLOOR -> sight.floor.toFloat()
        Anchor.TOP -> sight.top.toFloat()
    }

    private fun anchorOf(ledge: Ledge) = if (ledge.kind == LedgeKind.FLOOR) Anchor.FLOOR else Anchor.PAGE

    /** The floor is somewhere else each time that somebody has scrolled. */
    private fun fresh(spot: PetSpot) =
        if (spot.ledge.kind == LedgeKind.FLOOR) PetSpot(sight.floorLedge, spot.x) else spot

    private fun ledges(): List<Ledge>
    {
        val found = sight.things.filter {
            it.air >= unit * TALL && it.y > sight.top + unit * 0.9f && it.y < sight.floor - unit * 0.3f
        }
        return found.map { it.asLedge() } + sight.floorLedge
    }

    private fun PageLedge.asLedge() =
        Ledge(if (right - left > unit * WIDE) LedgeKind.BAR else LedgeKind.ICON, left, right, y)

    /** Calls [step] on every frame with 0 to 1. */
    private suspend fun animate(millis: Long, step: (Float) -> Unit)
    {
        if (millis <= 0) return step(1f)
        suspendCancellableCoroutine { end ->
            val own = Motion(now, millis, step, end)
            motion = own
            end.invokeOnCancellation { if (motion === own) motion = null }
        }
    }

    private fun smooth(progress: Float) = progress * progress * (3 - 2 * progress)
}
