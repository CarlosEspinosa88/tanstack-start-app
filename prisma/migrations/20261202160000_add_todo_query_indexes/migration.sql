CREATE INDEX "Todo_userId_done_createdAt_id_idx"
ON "Todo"("userId", "done", "createdAt", "id");

CREATE INDEX "Todo_userId_dueDate_idx"
ON "Todo"("userId", "dueDate");
