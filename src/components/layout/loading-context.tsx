"use client"

import * as React from "react"

type LoadingContextValue = {
  show: (message?: string) => void
  hide: () => void
  setLoading: (value: boolean, message?: string) => void
  naikkanPersen: (persen: number, message?: string) => void
}

const LoadingContext = React.createContext<LoadingContextValue | null>(null)

export function useGlobalLoading() {
  const ctx = React.useContext(LoadingContext)
  if (!ctx) throw new Error("useGlobalLoading must be used within LoadingProvider")
  return ctx
}

export function useOptionalGlobalLoading() {
  return React.useContext(LoadingContext)
}

export function LoadingContextProvider({
  children,
  value,
}: {
  children: React.ReactNode
  value: LoadingContextValue
}) {
  return <LoadingContext.Provider value={value}>{children}</LoadingContext.Provider>
}
