package com.example.avatar.web

import com.example.avatar.pet.Box
import com.example.avatar.pet.Ledge
import com.example.avatar.pet.LedgeKind
import com.example.avatar.pet.Neighbor
import com.example.avatar.pet.PetPlan
import com.example.avatar.pet.PetPlace
import com.example.avatar.pet.SeenMeetings

/**
 * Something on the page with an edge to stand on, in pixels of the page.
 *
 * @property air how much room there is above it before something else begins that people want to read.
 */
internal class PageLedge(val left: Int, val right: Int, val y: Int, val air: Int)

/**
 * What the pets see of the page. All heights are measured from the top of the page and not of the window, so
 * nothing on it moves when somebody scrolls. Only the floor does.
 */
internal class PageSight
{
    var things = emptyList<PageLedge>()
    var width = 0
    var top = 0
    var floor = 0

    /** The user wants the page for themselves. */
    var busy = false

    val screen get() = Box(0, top, width, floor)
    val floorLedge get() = Ledge(LedgeKind.FLOOR, 0, width, floor)
}

/** All pets of one page or stage. Through it they see each other. */
internal class PagePack(val sight: PageSight)
{
    private val pets = linkedMapOf<Long, PageWalker>()
    private var lastCame: Long? = null
    val seen = SeenMeetings()
    val place = PetPlace.HOME

    /** Asks a pet what it does with a visitor. */
    var onGreet: (from: Neighbor, to: Long) -> PetPlan? = { _, _ -> null }

    /** The pet that a pet is busy with. */
    var busyWith: (id: Long) -> Long? = { null }

    fun add(walker: PageWalker)
    {
        pets[walker.id] = walker
    }

    fun othersThan(id: Long): List<Neighbor> =
        pets.values.filter { it.id != id }.mapNotNull { it.asNeighbor()?.copy(with = busyWith(it.id)) }

    fun shownBesides(id: Long): Int = pets.values.count { it.id != id && it.shown }

    fun enter(gap: Long): Boolean
    {
        val now = clock()
        val isFree = lastCame.let { it == null || now - it >= gap }
        if (isFree) lastCame = now
        return isFree
    }

    /** Nobody can help looking when another one moves close by. */
    fun onMoved(mover: PageWalker)
    {
        for (pet in pets.values) if (pet !== mover && pet.shown && mover.shown) pet.look(mover)
    }

    fun greet(from: Long, to: Long): PetPlan? = pets[from]?.asNeighbor()?.let { onGreet(it, to) }
}
