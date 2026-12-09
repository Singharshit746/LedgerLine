import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { message: error.message || 'Unexpected error' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error(error, info.componentStack)
  }

  render() {
    if (this.state.message) {
      return (
        <main className="legal">
          <div className="wrap">
            <p className="kicker">Ledgerline</p>
            <h1>The workspace hit an error.</h1>
            <p className="muted">{this.state.message}</p>
            <p>
              <button className="btn" type="button" onClick={() => this.setState({ message: '' })}>
                Reload the view
              </button>
            </p>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
