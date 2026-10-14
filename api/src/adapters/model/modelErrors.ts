export class ModelConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ModelConfigurationError'
  }
}

export class ModelRequestError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
    readonly retryable = true
  ) {
    super(message)
    this.name = 'ModelRequestError'
  }
}

export class ModelBudgetExceededError extends ModelRequestError {
  constructor(message: string) {
    super(message, 429, false)
    this.name = 'ModelBudgetExceededError'
  }
}
