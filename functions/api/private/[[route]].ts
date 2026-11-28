import { privateApi, type PrivateEnv } from '../../../src/private/server';
export function onRequest(context:{request:Request;env:PrivateEnv}):Promise<Response> {
  return privateApi(context.request,context.env);
}
