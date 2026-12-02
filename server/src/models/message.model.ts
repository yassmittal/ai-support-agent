import { type InferSchemaType, Schema, type Types, model } from 'mongoose';

export const MESSAGE_ROLES = ['user', 'assistant'] as const;

const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: MESSAGE_ROLES, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true },
);

// A user message and its reply can share a millisecond; _id keeps them in insertion order.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Message = model('Message', messageSchema);

type MessageFields = InferSchemaType<typeof messageSchema> & { _id: Types.ObjectId };

export interface PublicMessage {
  id: string;
  conversationId: string;
  role: (typeof MESSAGE_ROLES)[number];
  content: string;
  createdAt: string;
}

export function toPublicMessage(message: MessageFields): PublicMessage {
  return {
    id: message._id.toString(),
    conversationId: message.conversationId.toString(),
    role: message.role,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  };
}
