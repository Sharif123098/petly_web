@file:OptIn(ExperimentalJsExport::class)

package com.example.avatar.web

import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetBrain
import com.example.avatar.pet.PetCoat
import com.example.avatar.pet.PetDay
import com.example.avatar.pet.PetDoing
import com.example.avatar.pet.PetEnergy
import com.example.avatar.pet.PetEvent
import com.example.avatar.pet.PetKind
import com.example.avatar.pet.PetMemory
import com.example.avatar.pet.PetMind
import com.example.avatar.pet.PetMoment
import com.example.avatar.pet.PetNature
import com.example.avatar.pet.PetPart
import com.example.avatar.pose.PetGaze
import com.example.avatar.pose.PetJoint
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

internal fun kindOf(name: String): PetKind = PetKind.valueOf(name.uppercase())

/** The joints in the order of the matrices that every figure writes. */
@JsExport
fun jointNames(): Array<String> = PetJoint.entries.map { it.nodeName }.toTypedArray()

/** How big a kind of pet is compared with a cat. */
@JsExport
fun sizeOf(kind: String): Double = kindOf(kind).size.toDouble()

/** What this kind is usually like: how lively, brave, social and curious, from 0 to 1. */
@JsExport
fun natureOf(kind: String): Array<Double> =
    kindOf(kind).nature.run { arrayOf(lively, brave, social, curious) }.map { it.toDouble() }.toTypedArray()

/**
 * What a pet does today, as in the app: the same pet always does the same thing at the same moment.
 *
 * @return for each part of the day what it does and the minute after midnight when that ends.
 */
@JsExport
fun dayOf(id: Int, kind: String): Array<Array<Any>>
{
    val pet = kindOf(kind)
    val day = PetDay(id.toLong(), pet)
    val today = PetMoment.now().day
    val parts = mutableListOf<Array<Any>>()
    var minute = 0
    while (minute < 24 * 60)
    {
        val part = day.at(PetMoment(today, minute), pet.nature)
        val end = minOf(part.until, 24 * 60)
        parts += arrayOf<Any>(part.doing.name.lowercase(), end)
        minute = end
    }
    return parts.toTypedArray()
}

/** The page with all pets that are out on it. */
@JsExport
class PetPage
{
    private val sight = PageSight()
    internal val pack = PagePack(sight)
    private val pets = mutableListOf<RoamingPet>()

    init
    {
        pack.onGreet = { from, to -> pets.find { it.number == to }?.brain?.greeted(from) }
        pack.busyWith = { id -> pets.find { it.number == id }?.brain?.busyWith }
    }

    fun add(id: Int, kind: String, size: Double, friends: Array<Int>): RoamingPet =
        RoamingPet(id, kind, size, friends, this).also { pets += it }

    /** Everything that a pet can stand on: left, right, height and the air above, one after the other. */
    fun setLedges(numbers: Array<Int>)
    {
        sight.things = List(numbers.size / 4) {
            PageLedge(numbers[4 * it], numbers[4 * it + 1], numbers[4 * it + 2], numbers[4 * it + 3])
        }
    }

    /** What part of the page the user sees. The pets walk on [floor]. */
    fun setView(width: Int, top: Int, floor: Int)
    {
        sight.width = width
        sight.top = top
        sight.floor = floor
    }

    /** Tells all pets that something has moved. */
    fun notice()
    {
        for (pet in pets) pet.brain.onEvent(PetEvent.SCREEN_CHANGED)
    }

    /** While this is set every pet goes home and stays there. */
    fun setBusy(busy: Boolean)
    {
        sight.busy = busy
        notice()
    }

    /** Nobody can help looking at something that moves. */
    fun lookTo(x: Double, y: Double)
    {
        for (pet in pets) if (pet.isShown) pet.walker.lookTo(x.toFloat(), y.toFloat())
    }

    internal fun onTaken(id: Long)
    {
        for (pet in pets) if (pet.number != id) pet.brain.leftBy(id)
    }
}

/** A pet that comes and goes on the page. */
@JsExport
class RoamingPet internal constructor(
    val id: Int, val kind: String, val size: Double, friends: Array<Int>, private val page: PetPage
)
{
    internal val number = id.toLong()
    private val gaze = PetGaze()
    internal val walker = PageWalker(number, kindOf(kind), size.toFloat(), page.pack, gaze)
    // Whoever visits a page wants to see somebody, so nobody sleeps all day here.
    private val mind = PetMind(kindOf(kind), seen = page.pack.seen, day = { PetPart(PetDoing.PLAYING) }).apply {
        memory.value = PetMemory(trust = 0.75f, likes = friends.associate { "pet_$it" to 5 })
        energy = PetEnergy.PLAYFUL
    }
    internal val brain = PetBrain(scope, walker, mind, 3_600_000)
    private val figure = Figure(kindOf(kind), gaze, brain.hand)

    val bones: FloatArray get() = figure.bones
    val root: FloatArray get() = figure.root
    val x: Double get() = walker.x.toDouble()

    /** Measured from what the pet moves along with, see [anchor]. */
    val y: Double get() = walker.y.toDouble()

    /** "page", "floor" or "top". */
    val anchor: String get() = walker.anchor.name.lowercase()

    /** How many pixels of it are hidden behind the edge it stands on. */
    val hidden: Double get() = walker.hidden.toDouble()
    val isShown: Boolean get() = walker.shown && brain.state.value.action != PetAction.AWAY
    val isBusy: Boolean get() = figure.isBusy
    val doing: String get() = brain.state.value.run { duet?.meeting?.name ?: reaction?.name ?: action.name }.lowercase()

    fun start() = brain.start()

    /** Comes at once if it is away. */
    fun call() = brain.onEvent(PetEvent.CALLED)

    fun move(time: Double) = walker.tick(time)
    fun draw(time: Double) = figure.draw(brain.state.value, time.toLong())
    fun setWeight(weight: Double) = figure.setWeight(weight.toFloat())

    // The user's hand. Places go from 0 to 1, from the upper left of the pet's picture.

    fun touch(x: Double, y: Double) = brain.hand.touch(fromPicture(x.toFloat(), y.toFloat()))
    fun stroke(x: Double, y: Double) = brain.hand.move(fromPicture(x.toFloat(), y.toFloat()))
    fun letGo() = brain.onEvent(PetEvent.LET_GO)

    fun tap()
    {
        brain.onEvent(PetEvent.TAP)
        page.onTaken(number)
    }

    fun rest()
    {
        brain.hand.rest()
        brain.onEvent(PetEvent.LONG_PRESS)
        page.onTaken(number)
    }

    fun pickUp()
    {
        brain.onEvent(PetEvent.PICKED_UP)
        page.onTaken(number)
        walker.lift()
    }

    /** Moves the feet of a pet that is held to a place in the window. */
    fun carry(x: Double, y: Double) = walker.carry(x.toFloat(), y.toFloat())
    fun drop() = brain.onEvent(PetEvent.DROPPED)
}

/** A pet in its room, which can be turned around. */
@JsExport
class HomePet(val kind: String, trust: Double)
{
    private val gaze = PetGaze()
    private val mind = PetMind(kindOf(kind), day = { PetPart(PetDoing.PLAYING) }).apply {
        memory.value = PetMemory(trust = trust.toFloat())
        energy = PetEnergy.PLAYFUL
    }
    private val brain = PetBrain(scope, null, mind)
    private val figure = Figure(kindOf(kind), gaze, brain.hand)

    val bones: FloatArray get() = figure.bones
    val root: FloatArray get() = figure.root
    val isBusy: Boolean get() = figure.isBusy
    val doing: String get() = brain.state.value.run { reaction?.name ?: action.name }.lowercase()

    fun start() = brain.start()
    fun pause() = brain.pause()
    fun draw(time: Double, turn: Double, tilt: Double) =
        figure.draw(brain.state.value, time.toLong(), turn.toFloat(), tilt.toFloat())

    fun setWeight(weight: Double) = figure.setWeight(weight.toFloat())

    /** The pet shows at once what has changed most. */
    fun become(lively: Double, brave: Double, social: Double, curious: Double) = brain.become(
        PetNature(lively.toFloat(), brave.toFloat(), social.toFloat(), curious.toFloat()).limited()
    )

    fun touch(x: Double, y: Double) = brain.hand.touch(fromPicture(x.toFloat(), y.toFloat()))
    fun stroke(x: Double, y: Double) = brain.hand.move(fromPicture(x.toFloat(), y.toFloat()))
    fun tap() = brain.onEvent(PetEvent.TAP)

    fun rest()
    {
        brain.hand.rest()
        brain.onEvent(PetEvent.LONG_PRESS)
    }

    fun letGo() = brain.onEvent(PetEvent.LET_GO)

    /** How far away the user points, in lengths of the pet. */
    fun lookTo(across: Double, up: Double) = gaze.follow(across.toFloat(), up.toFloat(), clock())
}

/** The colours that a coat gives to fur, see PetDye in the app. Null for a pet's own fur. */
@JsExport
fun coatNames(): Array<String> = PetCoat.entries.map { it.name.lowercase() }.toTypedArray()
