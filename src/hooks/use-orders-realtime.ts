"use client"

import { useEffect, useRef } from "react"
import Pusher from "pusher-js"

const ORDERS_CHANNEL = "orders"
const PESANAN_EVENTS = ["new_order", "order_updated", "order_paid"]

let pusherInstance: Pusher | null = null
let subscriberCount = 0
const listeners = new Set<() => void>()

function pasangPusher() {
  const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY
  if (!pusherKey) return

  if (!pusherInstance) {
    pusherInstance = new Pusher(pusherKey, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "ap1",
    })
    const channel = pusherInstance.subscribe(ORDERS_CHANNEL)
    for (const event of PESANAN_EVENTS) {
      channel.bind(event, () => {
        for (const listener of listeners) listener()
      })
    }
  }
}

function lepasPusher() {
  if (subscriberCount > 0) return
  if (pusherInstance) {
    pusherInstance.disconnect()
    pusherInstance = null
  }
}

export function useOrdersRealtime(onEvent: () => void) {
  const onEventRef = useRef(onEvent)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  useEffect(() => {
    const listener = () => onEventRef.current()
    listeners.add(listener)
    subscriberCount += 1
    pasangPusher()

    return () => {
      listeners.delete(listener)
      subscriberCount = Math.max(0, subscriberCount - 1)
      lepasPusher()
    }
  }, [])
}
