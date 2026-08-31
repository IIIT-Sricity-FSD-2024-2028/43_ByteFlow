# 14 — Interceptors

There is exactly **one** interceptor in the codebase, and it is registered globally.

## `ResponseInterceptor`

Source: `backend/src/common/interceptors/response.interceptor.ts`.

```ts
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === "object" && "success" in data) {
          return data;
        }
        return { success: true, data, message: "Operation successful" };
      }),
    );
  }
}
```

### Purpose

Wrap every successful response in a consistent envelope:

```jsonc
{ "success": true, "data": <T>, "message": "Operation successful" }
```

If a controller already returns an object with a `success` field, the interceptor passes it through unchanged (so controllers can override the message, e.g. login/registration responses).

### Registration

In `app.module.ts`:

```ts
{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }
```

This makes it global, so every controller's response is automatically wrapped.

### Why an interceptor (not a service)?

- It runs after the controller but before the response is serialised.
- It has access to the observable that the controller returned, so it can `pipe(map(...))`.
- It does not need to be invoked manually.

### Implications for the frontend

`api-client.js` reads `data.success` on every response. If `false`, it throws with the message. If `true`, it returns `data.data` to the caller. The envelope is therefore part of the public contract.

## Other interceptors

**None.** The audit explicitly removed a "normalize interceptor" that previously existed (see audit gap #6) because it was dead code.
