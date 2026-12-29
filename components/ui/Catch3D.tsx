"use client";

import { Component, ReactNode } from 'react';

/** If a 3D scene fails to start, show something else instead of taking the whole site down */
export class Catch3D extends Component<{ children: ReactNode; fallback?: ReactNode; onFail?: () => void }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error: unknown) {
        console.error('3D view failed:', error);
        this.props.onFail?.();
    }
    render() { return this.state.failed ? this.props.fallback ?? null : this.props.children; }
}
