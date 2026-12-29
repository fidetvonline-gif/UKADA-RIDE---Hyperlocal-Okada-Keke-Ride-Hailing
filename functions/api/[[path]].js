import { handleApi } from '../../worker/api.js';
export const onRequest = ({ request, env }) => handleApi(request, env);
