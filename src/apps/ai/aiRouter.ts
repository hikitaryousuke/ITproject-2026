import { Router } from 'express';
import {
  getAiQuestionsHandler,
  postAiQuestionHandler,
} from './aiController';

export const aiApiRouter = Router();

aiApiRouter.get('/questions', getAiQuestionsHandler);
aiApiRouter.post('/questions', postAiQuestionHandler);
