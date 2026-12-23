package com.example.avatar.web

import com.example.avatar.pet.PetAction
import com.example.avatar.pet.PetHand
import com.example.avatar.pet.PetKind
import com.example.avatar.pet.PetState
import com.example.avatar.pet.PetWay
import com.example.avatar.pose.PetAnimator
import com.example.avatar.pose.PetGaze
import com.example.avatar.pose.PetJoint
import com.example.avatar.pose.PetShape
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

// The same camera as in the app: see PetScene there.
internal const val PICTURE_WIDTH = 1.45f
internal const val FEET = 0.82f
private const val EYE_HEIGHT = 2.17f
private const val EYE_DISTANCE = 9.455f
private const val LOOK_HEIGHT = 0.5f

/** The pet leans around its middle, so that it stays in the picture. */
private const val MIDDLE = 0.4f

private val JOINTS = PetJoint.entries.toTypedArray()

internal external object performance
{
    fun now(): Double
}

/** Everything on the page moves by this clock. */
internal fun clock(): Long = performance.now().toLong()

/** What is at this place of a pet's picture, where 0 is left or up and 1 is right or down. */
internal fun fromPicture(x: Float, y: Float): PetWay
{
    val far = hypot(EYE_HEIGHT - LOOK_HEIGHT, EYE_DISTANCE)
    return PetWay((x - 0.5f) * PICTURE_WIDTH, LOOK_HEIGHT + (0.5f - y) * PICTURE_WIDTH * far / EYE_DISTANCE)
}

/** Turns the states of one pet into the matrices that bend its model. */
internal class Figure(kind: PetKind, val gaze: PetGaze, val hand: PetHand)
{
    private val shape = PetShape.of(kind)
    private val animator = PetAnimator(kind, gaze, hand)
    private var played: PetState? = null

    /** One matrix per joint, all in one piece, ready for the graphics chip. */
    val bones = FloatArray(JOINTS.size * 16)

    /** Moves the whole pet. */
    val root = FloatArray(16)

    /** Whether something is on its way and needs every frame to look smooth. */
    val isBusy: Boolean get() = animator.isSettling || played?.let { it.reaction != null || it.action !in CALM } == true

    fun setWeight(weight: Float) = animator.setWeight(weight)

    fun draw(state: PetState, now: Long, turn: Float = 0f, tilt: Float = 0f)
    {
        if (state !== played)
        {
            animator.play(state, if (state.since > 0) state.since else now)
            played = state
        }
        animator.around = turn
        val matrices = animator.frame(now)
        for (joint in JOINTS) putBone(matrices[joint.ordinal], joint)
        turned(turn, tilt, matrices[PetJoint.ROOT.ordinal])
    }

    /** Points of the model are measured from the pet's middle, so they first move to their joint. */
    private fun putBone(m: FloatArray, joint: PetJoint)
    {
        val at = joint.ordinal * 16
        if (joint == PetJoint.ROOT)
        {
            // The whole pet moves instead, see root.
            for (i in 0..15) bones[at + i] = if (i % 5 == 0) 1f else 0f
            return
        }
        val place = shape[joint]
        for (i in 0..11) bones[at + i] = m[i]
        for (row in 0..2)
            bones[at + 12 + row] = m[12 + row] - m[row] * place.x - m[4 + row] * place.y - m[8 + row] * place.z
        bones[at + 15] = 1f
    }

    /** First what the pet does, then how the user has turned it, and last how far it leans to the viewer. */
    private fun turned(turn: Float, tilt: Float, m: FloatArray)
    {
        val a = turn * PI.toFloat() / 180
        val b = tilt * PI.toFloat() / 180
        val sinA = sin(a)
        val cosA = cos(a)
        val sinB = sin(b)
        val cosB = cos(b)
        for (column in 0..12 step 4)
        {
            val x = m[column]
            val y = m[column + 1]
            val z = m[column + 2]
            val w = m[column + 3]
            root[column] = cosA * x + sinA * z
            root[column + 1] = sinB * sinA * x + cosB * y - sinB * cosA * z + (MIDDLE - cosB * MIDDLE) * w
            root[column + 2] = -cosB * sinA * x + sinB * y + cosB * cosA * z - sinB * MIDDLE * w
            root[column + 3] = w
        }
    }

    private companion object
    {
        val CALM = setOf(
            PetAction.SIT, PetAction.LOOK, PetAction.DANGLE, PetAction.GRUMPY, PetAction.PURR, PetAction.SLEEP
        )
    }
}
