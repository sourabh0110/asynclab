import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
afterEach(() => vi.useRealTimers())

const setSlider = async (name: RegExp, value: number) => {
  const slider = screen.getByRole('slider', { name })
  // Range inputs can't be typed into, so fire a change event with the new value.
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slider, String(value))
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('App', () => {
  it('shows an empty timeline before the first run', () => {
    render(<App />)
    expect(screen.getByText(/to send requests and watch them here/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel all' })).toBeDisabled()
  })

  it('runs requests and shows the results', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<App />)
    await setSlider(/^requests/i, 3)
    await setSlider(/failure rate/i, 0)
    await setSlider(/hang rate/i, 0)

    await user.click(screen.getByRole('button', { name: 'Run' }))
    expect(screen.getByRole('button', { name: 'Cancel all' })).toBeEnabled()
    expect(screen.getByRole('group', { name: 'Requests' })).toBeDisabled()

    await act(() => vi.advanceTimersByTimeAsync(3000))

    const summary = within(screen.getByRole('region', { name: 'Run summary' }))
    const succeeded = summary.getByText('Succeeded').closest('div')!
    expect(within(succeeded).getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Timeline of 3 requests' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Run' })).toBeEnabled()
  })

  it('cancels everything with "Cancel all"', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<App />)
    await setSlider(/^requests/i, 4)
    await setSlider(/hang rate/i, 1)

    await user.click(screen.getByRole('button', { name: 'Run' }))
    await user.click(screen.getByRole('button', { name: 'Cancel all' }))
    await act(() => vi.advanceTimersByTimeAsync(10))

    const summary = within(screen.getByRole('region', { name: 'Run summary' }))
    const cancelled = summary.getByText('Cancelled').closest('div')!
    expect(within(cancelled).getByText('4')).toBeInTheDocument()
  })
})
