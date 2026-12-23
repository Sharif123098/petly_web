package java.util

import kotlin.js.Date

/** The one thing the pets need from Java's own library: how far this place is from Greenwich. */
class TimeZone private constructor()
{
    fun getOffset(time: Long): Int = -Date(time.toDouble()).getTimezoneOffset() * 60_000

    companion object
    {
        private val here = TimeZone()
        fun getDefault(): TimeZone = here
    }
}
