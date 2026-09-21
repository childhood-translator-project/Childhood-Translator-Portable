export interface ChatMessage {
  role: string
  content: string
}

export interface StructuredModelRequest {
  messages: ChatMessage[]
  schemaName: string
  schema: unknown
  maxCompletionTokens: number
  temperature?: number
}

export interface StructuredModelClient {
  generate(request: StructuredModelRequest): Promise<unknown>
}
