// Cloudflare's way in. All the thinking is in sync.js, which is also what the tests run.
import { DurableObject } from 'cloudflare:workers';
import { route, FamilyLogic, RegistryLogic } from './sync.js';

export class Family extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.logic = new FamilyLogic(ctx.storage); }
  fetch(request) { return this.logic.fetch(request); }
}
export class Registry extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.logic = new RegistryLogic(ctx.storage); }
  fetch(request) { return this.logic.fetch(request); }
}
export default { fetch: (request, env) => route(request, env) };
