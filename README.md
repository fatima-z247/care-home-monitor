# Care home monitor
Public URL: ADD YOUR AZURE URL

Tools and models: Claude (claude.ai), Claude Sonnet 5.5

## Run and deploy
`npm test`, then `npm start` (no packages to install). On Azure App Service (Linux, Node 24), connect this repository in Deployment Center. Feed address: `/api/feed`.

## Alert rules (design choices)
- Red: possible fall or missed dose (until staff mark it checked), or resident outside.
- Amber: dose more than 15 minutes late, out of own room or kettle on at night, or data missing or over 20 seconds old.
- Green: none of the above.

## Limitations
There is no staff login, and the feed address does not authenticate senders.

## Key decisions
ADD two or three links to a chat, commit or test.
