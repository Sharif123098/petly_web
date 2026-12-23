package com.example.avatar.web

import com.example.avatar.pet.LedgeKind
import com.example.avatar.pet.Neighbor
import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetAction.*
import com.example.avatar.pet.PetActor
import com.example.avatar.pet.PetCompany
import com.example.avatar.pet.PetCuddle
import com.example.avatar.pet.PetHand
import com.example.avatar.pet.PetMind
import com.example.avatar.pet.PetPlan
import com.example.avatar.pet.PetSpot
import com.example.avatar.pet.PetState
import com.example.avatar.pet.PetStep
import kotlin.math.abs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/** How much of the pet hides behind an edge, in pet lengths. */
private const val PEEKING = 0.55f

/** Whoever comes from so many lengths away runs, or everybody would have to wait for it. */
private const val FAR = 8f

/** The pet looks at the user for so long when it has arrived, and after it was put somewhere. */
private const val GREETING_MILLIS = 1_600L
private const val SETTLING_MILLIS = 5_000L

/** After so many things that it did, a pet may be in another mood. */
private const val MOOD_LASTS = 12

/**
 * The life of a pet on a page. What it thinks, how it plays and how it answers the user is the app's own code. Only
 * the coming and going is different from PetBrain: there a pet hides behind the edge of the screen and climbs over it.
 * A page shows open ground instead, where that looks like a ghost. So here the pets walk in from the sides, and stay.
 */
internal class PageBrain(private val scope: CoroutineScope, private val body: PageWalker, private val mind: PetMind)
{
    private val actor = PetActor(body, mind.kind)
    private val company = PetCompany(actor, body, mind)
    private val cuddle = PetCuddle(actor, mind)
    private var job: Job? = null

    /** On its way in, where the others can't reach it yet. */
    private var isComing = false

    val state: StateFlow<PetState> = actor.state

    /** The user's hand on this pet. */
    val hand: PetHand get() = cuddle.hand

    /** The pet that it is doing something with right now. */
    val busyWith: Long? get() = company.takeIf { it.isBusy }?.with

    /** Walks in over the floor, from a place that nobody sees. */
    fun come(from: Int, to: Int)
    {
        if (actor.action != AWAY) return
        mind.wakeUp(body.around)
        body.put(PetSpot(body.floor, from))
        body.show(true)
        actor.change(WALK, if (to < from) -1f else 1f)
        interrupt {
            val far = abs(to - from) / body.around.unit
            actor.walk(PetSpot(body.floor, to), if (far > FAR) RUN else WALK)
            isComing = false
            actor.hold(LOOK, GREETING_MILLIS)
        }
        isComing = true
    }

    /** Is gone at once, so only call it when nobody sees the pet. */
    fun leave()
    {
        job?.cancel()
        hand.letGo()
        vanish()
    }

    fun tapped()
    {
        if (actor.action == PEEK) return interrupt(::climbOver)
        if (!canReact(actor.action)) return
        if (cuddle.isOn) cuddle.tap()
        else interrupt { cuddle.go(mind.touch.tapped(actor.sleeps, actor.stance, hand.part)) }
    }

    fun stroked()
    {
        if (!canReact(actor.action)) return
        val at = body.spot
        // A cross pet stops at once to be cross.
        if (cuddle.isOn && !mind.touch.isCross) cuddle.stroke(at, body.app)
        else interrupt { cuddle.go(mind.touch.stroked(at, body.app, actor.sleeps, actor.stance, hand.part)) }
    }

    fun pickedUp()
    {
        job?.cancel()
        isComing = false
        hand.letGo()
        actor.change(HELD)
    }

    fun dropped()
    {
        if (actor.action != HELD) return
        interrupt { if (actor.drop(placed = true)) actor.hold(LOOK, SETTLING_MILLIS) else vanish() }
    }

    /** Something that pets stand on has moved, or is gone. */
    fun groundMoved()
    {
        // In the air it looks where it lands anyway.
        if (actor.action in listOf(AWAY, HELD, LEAP, FALL) || body.stands()) return
        interrupt(::drop)
    }

    /** Another pet says hello. Returns what they do together, or null when this one doesn't notice. */
    fun greeted(by: Neighbor): PetPlan?
    {
        if (isComing || busyWith != null || !canReact(actor.action)) return null
        val spot = body.spot ?: return null
        val plan = mind.greetedBy(by, spot, body.around, body.now, actor.sleeps) ?: return null
        interrupt { company.follow(plan, by, hosting = true) }
        return plan
    }

    /** The user is busy with [other] now. Whoever did something together with it looks what that is. */
    fun leftBy(other: Long)
    {
        if (busyWith == other) interrupt { actor.hold(LOOK, 1_800) }
    }

    private fun canReact(action: PetAction) = action !in listOf(AWAY, HELD, LEAP, FALL, CLIMB, PEEK)

    /** Does [first] now, then goes on with its life. */
    private fun interrupt(first: suspend () -> Unit)
    {
        job?.cancel()
        isComing = false
        job = scope.launch {
            first()
            live()
        }
    }

    private suspend fun live()
    {
        var steps = 0
        while (actor.action != AWAY)
        {
            if (++steps % MOOD_LASTS == 0) mind.wakeUp(body.around)
            act()
        }
    }

    private suspend fun act()
    {
        val spot = body.spot ?: return drop()
        when (val step = mind.wishes.next(spot, body.around))
        {
            is PetStep.Rest -> actor.hold(step.action, step.millis)
            is PetStep.Beg -> actor.pass(actor.show(step.answer))
            is PetStep.Meet -> company.visit(step)
            is PetStep.Call -> company.call(step.who)
            is PetStep.Go -> if (step.action != LEAP) actor.walk(step.to, step.action)
                else if (!actor.leap(step.to)) vanish()

            // There is nothing to hide behind on open ground, so it only makes itself small.
            PetStep.Duck -> if (spot.ledge.kind == LedgeKind.FLOOR) actor.hold(CROUCH, 1_200) else duck()
        }
    }

    /** Hides behind the edge it stands on, and looks over it again. */
    private suspend fun duck()
    {
        actor.change(PEEK)
        body.sink(PEEKING, 450)
        actor.pass(1_500)
        climbOver()
    }

    private suspend fun climbOver()
    {
        actor.change(CLIMB, millis = 750)
        body.sink(0f, 750)
        if (!actor.land(0f)) vanish()
    }

    private suspend fun drop()
    {
        if (!actor.drop()) vanish()
    }

    private fun vanish()
    {
        body.show(false)
        actor.change(AWAY)
    }
}
