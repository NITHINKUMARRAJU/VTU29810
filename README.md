# AffordMed Notification Backend

## Overview
This project implements a notification backend service with REST APIs, real-time delivery support, and prioritization logic.

The implementation is intentionally simple and in-memory, and the design documentation below covers the full staged architecture for a production-grade notification system.

## Project structure

- `src/server.js` — starts Express + Socket.IO.
- `src/app.js` — Express application and routes.
- `src/routes/notifications.js` — notification API endpoints.
- `src/services/notificationService.js` — notification business logic.
- `src/models/notification.model.js` — request validation rules.
- `src/lib/socket.js` — real-time Socket.IO notification broadcast.
- `src/middleware/errorHandler.js` — centralized error response.

## Run locally

1. Install dependencies:
```powershell
npm install
```
2. Start the service:
```powershell
npm start
```
3. The API listens on `http://localhost:3000` by default.

## Stage 1: REST API design for Notification System

### Endpoints

1. `GET /api/notifications`
   - Query parameters: `userId` (required), `unread` (optional boolean), `limit`, `offset`, `sort`
   - Response: list of notifications with pagination metadata.

2. `POST /api/notifications`
   - Body: `userId`, `title`, `body`, optional `type`, `priority`, `placement`, `source`, `metadata`
   - Response: created notification object.

3. `PATCH /api/notifications/:id/read`
   - Marks a notification as read.
   - Response: updated notification object.

4. `PATCH /api/notifications/read-all`
   - Body or query: `userId`
   - Response: count of notifications marked read.

5. `DELETE /api/notifications/:id`
   - Deletes a notification.
   - Response: `204 No Content` if successful.

6. `GET /api/notifications/top`
   - Returns top N unread notifications by priority.

7. `GET /api/notifications/count`
   - Query: `userId`
   - Response: unread count.

8. `GET /health`
   - Health check endpoint.

### Request/Response Schemas

#### Create notification

Request body:
```json
{
  "userId": "string",
  "title": "string",
  "body": "string",
  "type": "general|alert|reminder|system",
  "priority": "low|normal|high|urgent",
  "placement": "feed|popup|banner",
  "source": "string",
  "metadata": { "any": "value" }
}
```

Response:
```json
{
  "id": "string",
  "userId": "string",
  "title": "string",
  "body": "string",
  "type": "general",
  "placement": "feed",
  "source": "system",
  "priority": "normal",
  "metadata": {},
  "read": false,
  "createdAt": "ISO8601",
  "updatedAt": "ISO8601"
}
```

#### Fetch notifications

Query params: `userId`, `unread`, `limit`, `offset`, `sort`

Response:
```json
{
  "total": 123,
  "limit": 50,
  "offset": 0,
  "results": [ ... ]
}
```

#### Mark read

Response: notification object after update.

#### Delete notification

Response: `204 No Content`

### Headers and status codes

- `Content-Type: application/json`
- `Authorization` for future auth support
- `200 OK` for successful reads and updates
- `201 Created` for `POST /api/notifications`
- `204 No Content` for successful deletions
- `400 Bad Request` for missing required fields
- `404 Not Found` for missing notifications
- `500 Internal Server Error` for unhandled failures

### Design considerations

- `userId` is mandatory for fetch, unread count, and bulk updates.
- `unread` query supports `true`/`false` filtering.
- Pagination with `limit`/`offset`; default `limit=50`.
- Real-time delivery uses Socket.IO channels keyed by `user:{userId}`.
- Validation is handled with Joi to reject malformed payloads.

## Stage 2: Database selection and schema design

### Recommended database

- Primary choice: PostgreSQL.
- Reason: strong relational integrity, JSON support, query indexing, predictable transactions.
- Alternative: MongoDB for flexible schema, but relational querying on notifications is easier in PostgreSQL.

### Schema design

Table: `notifications`

Columns:
- `id` UUID PRIMARY KEY
- `user_id` VARCHAR NOT NULL
- `title` TEXT NOT NULL
- `body` TEXT NOT NULL
- `type` VARCHAR NOT NULL
- `priority` VARCHAR NOT NULL
- `placement` VARCHAR NOT NULL
- `source` VARCHAR NOT NULL
- `metadata` JSONB NOT NULL DEFAULT '{}'
- `read` BOOLEAN NOT NULL DEFAULT FALSE
- `created_at` TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
- `updated_at` TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()

### Indexing strategy

- `CREATE INDEX idx_notifications_user_created_at ON notifications(user_id, created_at DESC);`
- `CREATE INDEX idx_notifications_user_read_created_at ON notifications(user_id, read, created_at DESC);`
- `CREATE INDEX idx_notifications_user_priority ON notifications(user_id, priority);`
- `CREATE INDEX idx_notifications_user_read ON notifications(user_id, read);`

### Scaling considerations

- Partition by `user_id` or time windows if table exceeds hundreds of millions of rows.
- Use a separate `notification_read_state` table only if read statuses must be tracked by device/session.
- Use write-through cache or a materialized view for unread counts.

### Sample queries

Fetch latest notifications:
```sql
SELECT *
FROM notifications
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;
```

Fetch unread notifications:
```sql
SELECT *
FROM notifications
WHERE user_id = $1 AND read = FALSE
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;
```

Mark a notification read:
```sql
UPDATE notifications
SET read = TRUE, updated_at = NOW()
WHERE id = $1 AND user_id = $2;
```

Mark all read for a user:
```sql
UPDATE notifications
SET read = TRUE, updated_at = NOW()
WHERE user_id = $1 AND read = FALSE;
```

Delete notification:
```sql
DELETE FROM notifications
WHERE id = $1 AND user_id = $2;
```

Top unread by score:
```sql
SELECT *,
  (CASE WHEN placement = 'popup' THEN 3 WHEN placement = 'banner' THEN 2 ELSE 1 END) *
  (CASE WHEN priority = 'urgent' THEN 5 WHEN priority = 'high' THEN 4 WHEN priority = 'normal' THEN 2 ELSE 1 END) *
  (1 + GREATEST(0, INTERVAL '24 hours' - (NOW() - created_at)) / INTERVAL '24 hours') AS score
FROM notifications
WHERE user_id = $1 AND read = FALSE
ORDER BY score DESC
LIMIT $2;
```

## Stage 3: Query performance analysis for unread notifications

### Why queries slow at scale

- Full table scans when indexes are missing.
- High cardinality on `user_id` with many rows per user.
- Sorting large result sets by `created_at` without an index.
- `OFFSET` scans through rows, making deep pages expensive.
- Joins or computed score calculations can add CPU overhead.

### Recommended indexes

- `user_id, read, created_at DESC` for unread fetches.
- `user_id, created_at DESC` for recent notifications.
- `user_id, read` for count-only queries.

### Query optimizations

- Avoid `SELECT *` when only a subset of fields is needed.
- Use `LIMIT` with keyset pagination instead of large `OFFSET`.
- Cache unread counts separately.
- Precompute priority scores in a materialized column when using ranking.
- Use partial indexes for active unread notifications:
  `CREATE INDEX idx_notifications_user_unread ON notifications(user_id, created_at DESC) WHERE read = FALSE;`

## Stage 4: Caching and performance improvements

### Suggested caching patterns

- `Redis` for unread count per user and top notifications.
- Cache user notification list or badge count in a fast in-memory store.
- Use client-side caching with ETag/`If-Modified-Since`.
- Cache results for short TTLs (e.g. 3-10 seconds) to reduce DB load.

### Tradeoffs

- Freshness vs cost: tighter TTL yields fresher data, higher cache churn.
- Complexity: invalidation logic for read status and deletes adds overhead.
- Memory storage: caching a large feed for many users increases memory usage.
- Stale reads: acceptable for non-critical notifications; use real-time delivery for freshness.

### Recommended approach

- Cache unread count in Redis with a counter key `notifications:unread_count:{userId}`.
- Invalidate or decrement on read events.
- Cache `top` notification payloads for a brief interval.
- Keep the primary notification list in the DB and use caching only for hot read operations.

## Stage 5: Scalable notification broadcast architecture for 50,000 users

### Architecture components

- Producer publishes notification creation events to a queue.
- Worker pool consumes events and stores notifications in the DB.
- Worker publishes real-time delivery messages to Socket.IO or WebSocket hubs.
- Retry logic handles transient failures.
- Idempotency ensures duplicate events do not create multiple notifications.
- Failure recovery uses dead-letter queues and monitoring.

### Pseudocode

```js
function enqueueNotification(event) {
  const message = {
    eventId: event.id,
    userId: event.userId,
    payload: event.payload,
    createdAt: Date.now(),
  };

  queue.publish("notifications.create", message);
}

async function workerProcess() {
  queue.consume("notifications.create", async (message) => {
    const event = JSON.parse(message.body);
    if (await alreadyProcessed(event.eventId)) {
      return queue.ack(message);
    }

    try {
      await db.transaction(async (trx) => {
        await trx("notifications").insert({
          id: event.messageId,
          user_id: event.userId,
          title: event.payload.title,
          body: event.payload.body,
          read: false,
          created_at: trx.raw("NOW()"),
          updated_at: trx.raw("NOW()"),
        });
        await markEventProcessed(event.eventId, trx);
      });

      await broadcastToUser(event.userId, event.payload);
      queue.ack(message);
    } catch (err) {
      if (isTransient(err) && message.attempts < 5) {
        await queue.nack(message, { delay: backoffDelay(message.attempts) });
      } else {
        await queue.moveToDeadLetter(message);
      }
    }
  });
}
```

### Key design notes

- `queue.publish` decouples producers from workers.
- `alreadyProcessed(eventId)` implements idempotent writes.
- `dead-letter` queue captures permanent failures.
- Use multiple worker processes to handle burst load.
- Use a dedicated `retries` strategy with exponential backoff.
- Real-time events should be published separately from DB writes.

## Stage 6: Top N unread notifications algorithm

### Goals

- Prioritize by placement, result, event importance
- Apply recency weighting so newer notifications appear higher

### Ranking formula

```
score = placementWeight * priorityWeight * recencyWeight
```

Where:
- `placementWeight`: `popup=3`, `banner=2`, `feed=1`
- `priorityWeight`: `urgent=5`, `high=4`, `normal=2`, `low=1`
- `recencyWeight`: `1 + max(0, (24h - age) / 24h)`

### Pseudocode

```js
function computeScore(notification) {
  const placement = {
    feed: 1,
    popup: 3,
    banner: 2,
  };
  const priority = {
    low: 1,
    normal: 2,
    high: 4,
    urgent: 5,
  };

  const ageMs = Date.now() - new Date(notification.createdAt).getTime();
  const recency = Math.max(1, 1 + (86400000 - ageMs) / 86400000);

  return placement[notification.placement] * priority[notification.priority] * recency;
}

function topUnread(notifications, limit) {
  return notifications
    .filter((notification) => !notification.read)
    .sort((a, b) => computeScore(b) - computeScore(a))
    .slice(0, limit);
}
```

### Practical behavior

- Recent urgent popups rank highest.
- Older low-priority feed notifications rank lower.
- Read notifications are excluded.
- The score is simple enough for in-memory ranking and can be translated into SQL or search queries.
