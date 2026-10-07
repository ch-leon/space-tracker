export interface CBDotsProps {
  color?: string
  size?: number
  opacity?: number
  on?: boolean
}

/** Halftone is retired. Call sites stay so screens compile; nothing is painted. */
export function CBDots(_props: CBDotsProps) {
  void _props
  return null
}
