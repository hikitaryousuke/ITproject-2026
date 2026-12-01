import { Router } from 'express';
import {
  aiV2AvailabilityMiddleware,
  getConversationsHandler,
  getConversationTurnsHandler,
  postConversationHandler,
  postConversationTurnHandler,
} from './aiV2Controller';

export const aiV2ApiRouter = Router();

aiV2ApiRouter.use(aiV2AvailabilityMiddleware);

aiV2ApiRouter.get('/conversations', getConversationsHandler);
aiV2ApiRouter.post('/conversations', postConversationHandler);
aiV2ApiRouter.get('/conversations/:id/turns', getConversationTurnsHandler);
aiV2ApiRouter.post('/conversations/:id/turns', postConversationTurnHandler);
