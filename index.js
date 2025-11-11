import express, { json, response } from 'express';

import { router } from './routes/chat-route.js';
import bodyParser from 'body-parser';
export const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/webhook', router);


app.listen(port, () => {
    console.log(`webhook ejecutandose en http://localhost:${port}`);
})