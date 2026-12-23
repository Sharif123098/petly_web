@file:OptIn(ExperimentalJsExport::class)

package com.example.avatar.web

import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetActor
import com.example.avatar.pet.PetAnswer
import com.example.avatar.pet.PetHand
import com.example.avatar.pet.PetReaction
import com.example.avatar.pet.PetSpot
import com.example.avatar.pose.PetGaze
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.random.Random
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

private const val FOREVER = 3_600_000L

/** Whatever looks good when nobody has petted the pet. */
private val GAMES = listOf(
    PetReaction.HOP, PetReaction.SPIN, PetReaction.DANCE, PetReaction.POUNCE, PetReaction.BOW, PetReaction.WIGGLE,
    PetReaction.FLICK, PetReaction.RUMBLE, PetReaction.ROLL_ABOUT
)

/**
 * A pet on a place of its own that shows what it does at any time of its day.
 *
 * @param width how wide its place is, in pixels.
 * @param side which way it looks when it rests: -1 is left and 1 is right.
 */
@JsExport
class DayPet(val kind: String, val size: Double, private val width: Int, private val side: Int)
{
    private val pet = kindOf(kind)
    private val sight = PageSight()
    private val pack = PagePack(sight)
    private val gaze = PetGaze()
    private val walker = PageWalker(1, pet, size.toFloat(), pack, gaze)
    private val actor = PetActor(walker, pet)
    private val figure = Figure(pet, gaze, PetHand())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var job: Job? = null

    /** What it does now, in the words of [dayOf]. */
    var doing = ""
        private set

    val bones: FloatArray get() = figure.bones
    val root: FloatArray get() = figure.root

    /** Measured from the left edge of its place. */
    val x: Double get() = walker.x.toDouble()
    val isBusy: Boolean get() = figure.isBusy

    init
    {
        sight.width = width
        pack.add(walker)
        walker.put(PetSpot(sight.floorLedge, width / 2))
        walker.show(true)
        actor.change(PetAction.SIT, side * 0.4f)
    }

    fun move(time: Double) = walker.tick(time)
    fun draw(time: Double) = figure.draw(actor.state.value, time.toLong())
    fun destroy() = scope.cancel()

    /** Begins with something else, unless the pet is already doing that. */
    fun live(next: String)
    {
        if (next == doing) return
        val slept = doing == "asleep"
        doing = next
        job?.cancel()
        job = scope.launch {
            if (slept) actor.hold(PetAction.STRETCH, 1_800, side * 0.5f)
            when (next)
            {
                "asleep" -> actor.hold(PetAction.SLEEP, FOREVER, side * 0.5f)
                "resting" -> while (true) rest()
                "exploring" -> while (true) explore()
                else -> while (true) play()
            }
        }
    }

    private suspend fun rest()
    {
        val action = listOf(PetAction.DANGLE, PetAction.DANGLE, PetAction.GROOM, PetAction.SIT).random()
        actor.hold(action, Random.nextLong(3_500, 7_000), side * 0.4f)
    }

    private suspend fun explore()
    {
        wander(PetAction.WALK)
        actor.hold(PetAction.LOOK, Random.nextLong(1_400, 2_800))
    }

    private suspend fun play()
    {
        val game = GAMES.filter { it.suits(pet) }.random()
        actor.pass(actor.show(PetAnswer(game, Random.nextLong(game.millis.first.toLong(), game.millis.last + 1L))))
        if (Random.nextInt(3) == 0) wander(PetAction.RUN)
    }

    private suspend fun wander(action: PetAction)
    {
        val at = walker.spot ?: return
        val unit = size / PICTURE_WIDTH
        val room = (unit * 0.6).roundToInt()
        if (width <= 2 * room) return
        val to = List(6) { Random.nextInt(room, width - room) }.maxBy { abs(it - at.x) }
        actor.walk(PetSpot(at.ledge, to), action)
    }
}
