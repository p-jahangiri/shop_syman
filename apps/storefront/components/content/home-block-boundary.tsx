'use client';
import { Component, type ReactNode } from 'react';

type State = { hasError: boolean };

/**
 * Isolates rendering errors in individual dynamic home blocks so a single malformed
 * block can never take down the storefront home page.
 */
export class HomeBlockBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}
