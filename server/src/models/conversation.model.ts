import { type InferSchemaType, Schema, type Types, model } from 'mongoose';

export const CONVERSATION_TITLE_MAX_LENGTH = 60;

const conversationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: CONVERSATION_TITLE_MAX_LENGTH },
  },
  { timestamps: true },
);

// _id breaks ties in updatedAt so the order is stable (and cursor-pageable later).
conversationSchema.index({ userId: 1, updatedAt: -1, _id: -1 });

export const Conversation = model('Conversation', conversationSchema);

type ConversationFields = InferSchemaType<typeof conversationSchema> & { _id: Types.ObjectId };

export interface PublicConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export function toPublicConversation(conversation: ConversationFields): PublicConversation {
  return {
    id: conversation._id.toString(),
    title: conversation.title,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
  };
}
