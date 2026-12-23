@file:OptIn(ExperimentalJsExport::class)

package com.example.avatar.web

import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetActor
import com.example.avatar.pet.PetCompany
import com.example.avatar.pet.PetHand

import com.example.avatar.pet.PetManner
import com.example.avatar.pet.PetMeeting
import com.example.avatar.pet.PetMind
import com.example.avatar.pet.PetPlan
import com.example.avatar.pet.PetPlanner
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
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** Everything two pets can do together when both are awake. */
@JsExport
fun meetingNames(): Array<String> =
    PetMeeting.entries.filter { it.manner != PetManner.ASLEEP }.map { it.name.lowercase() }.toTypedArray()

/** One of two pets on a stage. */
@JsExport
class StagePet internal constructor(id: Long, val kind: String, val size: Double, internal val pack: PagePack)
{
    internal val pet = kindOf(kind)
    private val gaze = PetGaze()
    internal val walker = PageWalker(id, pet, size.toFloat(), pack, gaze)
    internal val mind = PetMind(pet)
    internal val actor = PetActor(walker, pet)
    internal val company = PetCompany(actor, walker, mind)
    private val figure = Figure(pet, gaze, PetHand())

    val bones: FloatArray get() = figure.bones
    val root: FloatArray get() = figure.root
    val x: Double get() = walker.x.toDouble()

    /** Above the floor if this is less than 0. */
    val y: Double get() = walker.y.toDouble()
    val isBusy: Boolean get() = figure.isBusy

    fun move(time: Double) = walker.tick(time)
    fun draw(time: Double) = figure.draw(actor.state.value, time.toLong())

    internal val unit get() = size.toFloat() / PICTURE_WIDTH
}

/**
 * Two pets on a stage that do whatever they are asked to.
 *
 * @param height how high the stage is. The pets stand on its lower edge.
 */
@JsExport
class PetDuo(kind: String, size: Double, otherKind: String, otherSize: Double, private var width: Int, height: Int)
{
    private val sight = PageSight()
    private val pack = PagePack(sight)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var job: Job? = null
    val left = StagePet(1, kind, size, pack)
    val right = StagePet(2, otherKind, otherSize, pack)

    /** Called with the name of whatever begins, and with nothing when it is over. */
    var onPlay: (String) -> Unit = {}

    init
    {
        resize(width, height)
        for ((pet, part) in listOf(left to 0.3f, right to 0.7f))
        {
            pack.add(pet.walker)
            pet.walker.put(PetSpot(sight.floorLedge, (width * part).roundToInt()))
            pet.walker.show(true)
            pet.actor.change(PetAction.SIT, if (pet === left) 0.5f else -0.5f)
        }
    }

    fun resize(newWidth: Int, height: Int)
    {
        width = newWidth
        sight.width = newWidth
        sight.floor = height
    }

    /** Whether these two can do this. */
    fun can(name: String): Boolean = leaderOf(PetMeeting.valueOf(name.uppercase())) != null

    fun play(name: String)
    {
        val meeting = PetMeeting.valueOf(name.uppercase())
        val leader = leaderOf(meeting) ?: return
        job?.cancel()
        job = scope.launch {
            onPlay(name)
            meet(meeting, leader)
            onPlay("")
            while (true) rest()
        }
    }

    fun destroy() = scope.cancel()

    private fun leaderOf(meeting: PetMeeting): StagePet?
    {
        val able = listOf(left to right, right to left).filter { (a, b) -> meeting.suits(a.pet, b.pet) }
        return if (able.isEmpty()) null else able.random().first
    }

    private suspend fun meet(meeting: PetMeeting, leader: StagePet)
    {
        val other = if (leader === left) right else left
        val (first, second) = if (left.walker.x <= right.walker.x) left to right else right to left
        // Whoever was interrupted in the air comes down first.
        for (pet in listOf(first, second)) if (pet.walker.spot == null)
            pet.walker.put(PetSpot(sight.floorLedge, pet.walker.x.roundToInt()))
        val gap = meeting.distance(first.pet, first.unit, second.pet, second.unit)
        // A chase needs a run-up, and everything else happens in the middle.
        val middle = if (meeting == PetMeeting.CHASE) gap / 2 + maxOf(first.unit, second.unit) * 0.7f else width / 2f
        together(
            { it.goTo((middle + if (it === first) -gap / 2 else gap / 2).roundToInt()) }
        )
        val host = leader.walker.spot ?: return
        val visitor = other.walker.asNeighbor() ?: return
        val hostNeighbor = leader.walker.asNeighbor() ?: return
        val planner = PetPlanner(host, leader.pet, leader.unit, visitor, clock())
        val millis = if (meeting.millis.last > 0) meeting.millis.last.toLong() else 0
        if (!planner.add(meeting, true, Random.nextInt(1_000), millis)) return
        val plan: PetPlan = planner.plan()
        together({ if (it === leader) it.company.follow(plan, visitor, true) else it.company.follow(plan, hostNeighbor, false) })
    }

    private suspend fun StagePet.goTo(x: Int)
    {
        val at = walker.spot ?: return
        if (abs(at.x - x) < unit * 0.06f) return
        // Close by it only makes a few careful steps, as pets do.
        actor.walk(PetSpot(at.ledge, x), if (abs(at.x - x) > 2.5f * unit) PetAction.RUN else PetAction.WALK)
    }

    private suspend fun rest() = together({
        val friend = if (it === left) right else left
        val side = if (friend.walker.x < it.walker.x) -1f else 1f
        val doing = listOf(PetAction.SIT, PetAction.LOOK, PetAction.SIT, PetAction.GROOM).random()
        it.actor.hold(doing, Random.nextLong(2_600, 4_800), side * 0.5f)
    })

    private suspend fun together(what: suspend (StagePet) -> Unit) = coroutineScope {
        launch { what(left) }
        launch { what(right) }
    }

}
