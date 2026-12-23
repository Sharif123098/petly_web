package com.example.avatar.pose

// What Java gives the app without asking for it. Browsers don't have it, so here it is in this package.

/** A page has only one thread, so there is nothing to do. */
internal annotation class Volatile

internal object Math
{
    const val PI = kotlin.math.PI
    fun toDegrees(radians: Double): Double = radians * 180 / PI
}

internal object System
{
    fun currentTimeMillis(): Long = kotlin.js.Date.now().toLong()
}
