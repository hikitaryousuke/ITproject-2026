import { Router } from 'express';
import {
  deleteTodoHandler,
  getTodosHandler,
  patchTodoHandler,
  postTodoHandler,
} from './todoController';

export const todoRouter = Router();

todoRouter.get('/', getTodosHandler);
todoRouter.post('/', postTodoHandler);
todoRouter.patch('/:id', patchTodoHandler);
todoRouter.delete('/:id', deleteTodoHandler);
