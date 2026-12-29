import type { Gesture } from './gestureTypes'

interface GestureState {
  candidate: Gesture
  confirmed: Gesture
  count: number
}

export class GestureStabilizer {
  private states = new Map<string, GestureState>()

  private readonly requiredFrames = 3

  update(hand: string, gesture: Gesture): Gesture {
    let state = this.states.get(hand)

    if (!state) {
      state = {
        candidate: gesture,
        confirmed: 'UNKNOWN',
        count: 0
      }

      this.states.set(hand, state)
    }

    if (state.candidate === gesture) {
      state.count++
    } else {
      state.candidate = gesture
      state.count = 1
    }

    if (state.count >= this.requiredFrames) {
      state.confirmed = state.candidate
    }

    return state.confirmed
  }

  retain(activeHands: string[]): void {
    for (const hand of this.states.keys()) {
      if (!activeHands.includes(hand)) {
        this.states.delete(hand)
      }
    }
  }

  reset(): void {
    this.states.clear()
  }
}
