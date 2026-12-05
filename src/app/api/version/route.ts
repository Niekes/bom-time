// Public: the sign-in page needs it too, and a build ID reveals nothing (docs/adr/0008)
export const GET = () => Response.json({ id: process.env.NEXT_DEPLOYMENT_ID });
