// Vercel Node function: common module is cached per warm instance.
let handler;
module.exports = async (request,response) => {
  handler ||= import('../server/twin-handler.mjs').then(({createApiHandler})=>createApiHandler());
  return (await handler)(request,response);
};
