import fs from 'fs';
import axios from 'axios';
import config from '../config/config.js';
import conex from '../database/db.js';

export const verifyWebhook = (req, res) => {
    const VERIFY_TOKEN = config.tokenMeta;
    let mode = req.query["hub.mode"]
    let token = req.query["hub.verify_token"]
    let challenge = req.query["hub.challenge"]

    if (mode && token) {
        if (mode === "subscribe" && token === VERIFY_TOKEN) {
            console.log("WEBHOOK_VERIFYED");
            res.status(200).send(challenge);
        } else {
            res.sendStatus(403);
        }
    }
}

export const receiveWebhook = (req, res) => {
    console.log("RECIBIENDO RESPUESTA POR POST ===== ")
    let request = JSON.stringify(req.body, null, 2);
    // console.log(request);
    let typeMessage, to, from, fromName, internalId, statusmsg;

    //Validar si el mensaje es solo para notificar un estatus
    if (req.body.entry[0].changes[0].value?.statuses) {
        typeMessage = "status";
        statusmsg = req.body.entry[0].changes[0].value.statuses[0].status
        to = req.body.entry[0].changes[0].value.statuses[0].recipient_id
    }
    //Validar si em mensaje es de tipo texto y/o con multimedia
    if (req.body.entry[0].changes[0].value?.messages) {
        typeMessage = req.body.entry[0].changes[0].value.messages[0].type;
        to = req.body.entry[0].changes[0].value.metadata.display_phone_number;
        from = req.body.entry[0].changes[0].value.messages[0].from;
        fromName = req.body.entry[0].changes[0].value.contacts[0].profile.name;
        internalId = req.body.entry[0].changes[0].value.messages[0].id;
    }

    let msg = "", getUrl = "", cliente = "", idMedia = "", numRecepcion = "", statusMsg = "", mediaType = "", filename = "", typeMedia = "";
    let direccion = 0, chatId = 0, mensajeId = 0;
    fromName = fromName != undefined || fromName != "" ? fromName : ".";

    if (fromName != "") {
        direccion = 0
        cliente = "whatsapp:+" + from
        numRecepcion = 'whatsapp:+' + to
    } else {
        direccion = 1
        cliente = "whatsapp:+" + to
        numRecepcion = 'whatsapp:+' + from
    }

    if (typeMessage != "text" && typeMessage != "status") {
        let obj = new Object();

        if (typeMessage == "image") {
            idMedia = req.body.entry[0].changes[0].value.messages[0].image.id
            mediaType = req.body.entry[0].changes[0].value.messages[0].image.mime_type
            typeMedia = mediaType.slice(6) //Obtener el tipo de imagen

            if (req.body.entry[0].changes[0].value.messages[0].image?.caption) {
                msg = req.body.entry[0].changes[0].value.messages[0].image.caption
            }
        }
        if (typeMessage == "video") {
            idMedia = req.body.entry[0].changes[0].value.messages[0].video.id
            mediaType = req.body.entry[0].changes[0].value.messages[0].video.mime_type
            typeMedia = mediaType.slice(6) //Obtener el tipo del video

            if (req.body.entry[0].changes[0].value.messages[0].video?.caption) {
                msg = req.body.entry[0].changes[0].value.messages[0].video.caption
            }
        }
        if (typeMessage == "audio") {
            idMedia = req.body.entry[0].changes[0].value.messages[0].audio.id
            mediaType = req.body.entry[0].changes[0].value.messages[0].audio.mime_type
            typeMedia = mediaType.slice(6) //Obtener el tipo del audio

            if (req.body.entry[0].changes[0].value.messages[0].audio?.caption) {
                msg = req.body.entry[0].changes[0].value.messages[0].audio.caption
            }
        }
        if (typeMessage == "document") {
            idMedia = req.body.entry[0].changes[0].value.messages[0].document.id
            mediaType = req.body.entry[0].changes[0].value.messages[0].document.mime_type
            typeMedia = mediaType.slice(6) //Obtener el tipo del document

            if (req.body.entry[0].changes[0].value.messages[0].document?.caption) {
                msg = req.body.entry[0].changes[0].value.messages[0].document.caption
            }
        }

        getUrlArchivo(idMedia)
            .then((result) => {
                if (getUrl != "" || getUrl != undefined) {
                    getUrl = result.url

                    descargarArchivo(getUrl)
                        .then((result) => {
                            console.log("result" + result)

                            validarChatExist();
                        });
                }
            });

    }
    if (typeMessage == "text") {
        msg = req.body.entry[0].changes[0].value.messages[0].text.body;
        validarChatExist();
    }


    //##Paso No 1 - Si el media es diferente de "text", entonces se obtiene el file, se descarga y se guarda localmente
    //##Paso No 2 - Si exixte un file, se manda al server
    //##Paso No 3 - Validar si existe el chat
    //##Paso No 4 - Si el chat no existe lo inserta y despues inserta el mensaje
    //##Paso No 5 - Si el chat ya existe entonces solo se inserta el mensaje

    // info on WhatsApp text message payload: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples#text-messages
    // ##Paso 3
    function validarMsgExist() {
        console.log("validando mensaje BD")
        conex.query(
            'SELECT id FROM chat_mensaje ' +
            'WHERE `externalId` = "' + internalId + '" ',
            (error, result, fiesl) => {
                console.log("Respuesta de select chat_mensaje => " + result)
                if (error) {
                    console.log(error)
                    throw error;
                } else {
                    if (result == undefined || result == "") {//SINO EXISTE - INSERTA MENSAJE
                        console.log("insertando mensaje")
                        insertMensaje();

                    } else {    //SI EXISTE - ACRTUALIZA ESTATUS
                        let id = JSON.parse(JSON.stringify(result));
                        mensajeId = id[0].id
                        updateMensaje()

                    }
                    // resp.send(result);
                }
            }
        );
    }

    function validarChatExist() {
        console.log("validando chat BD")
        conex.query(
            'SELECT id FROM chat ' +
            'WHERE (`from` = "whatsapp:+' + from + '" AND `to` = "whatsapp:+52' + to + '") OR (`from` = "whatsapp:+52' + to + '" AND `to` = "whatsapp:+' + from + '")',
            (error, result, fiesl) => {
                console.log("Validando respuesta chat => " + result);

                if (error) {
                    console.log(error)
                    throw error;
                } else {
                    if (result == undefined || result == "") {
                        //Si el Chat no existe entonces se inserta y posteriormente el mensaje
                        insertChat();

                    } else {
                        let id = JSON.parse(JSON.stringify(result));
                        chatId = id[0].id
                        // Si el chat ya existe entonces solo se hace el Insert en mensaje
                        console.log("validando mensaje")
                        validarMsgExist();
                    }
                    // resp.send(result);
                }
            }
        );
    }

    // ##Paso 4
    function insertChat() {
        let plataforma = "whatsapp";
        conex.query(
            'INSERT INTO chat(canal, nombre, externalId, source, creado, `from`, `to`, cliente, numRecepcion, leido, lastMessage)' +
            'VALUES((SELECT id FROM canal WHERE numero = "whatsapp:+52' + to + '"), "' + fromName + '", NULL, NULL, NOW(), "whatsapp:+' + from + '", "whatsapp:+52' + to + '", "' + cliente + '", "' + numRecepcion + '", 0 , NOW())',
            (error, result) => {
                if (error) {
                    console.log(error)
                    throw error;
                } else {
                    chatId = result.insertId

                    // Insert en chat_mensaje
                    insertMensaje();
                }
            }
        );
    }

    function updateMensaje() {
        conex.query(
            'UPDATE chat_mensaje SET status = "' + statusMsg + '"' +
            'WHERE `externalId` = "' + internalId + '" ',
            (error, result) => {
                console.log("chat_mensaje actualizado => " + result)
                if (error) {
                    console.log(error);
                    throw error;
                } else {
                    console.log(result);
                    // chatId = result.insertId

                }
            }
        );
    }

    // ##Paso 5
    function insertMensaje() {
        //   Insert en chat_mensaje
        filename = filename + "." + typeMedia;
        console.log("insertando mensaje BD")
        conex.query(
            'INSERT INTO chat_mensaje (chat, externalId, direccion, texto, leido, fecha, mediaType, media) ' +
            'VALUES (' + chatId + ', "' + internalId + '", ' + direccion + ', "' + msg + '", 0, NOW(), "' + mediaType + '", "' + filename + '")',
            (error, result) => {
                if (error) {
                    console.log(error)
                    throw error;
                } else {
                    console.log("Insert chat_mensaje " + result)
                }
            }
        )
    }

    // ##Paso 2
    async function descargarArchivo(url) {
        console.log(" token meta " + config.tokenMeta)
        let resp = "";
        filename = `ME-WA-BU-` + generarRandomString(28);
        console.log(filename);
        var req = {
            method: 'get',
            url: url,
            headers: {
                'Authorization': 'Bearer ' + config.tokenMeta
            },
            responseType: 'arraybuffer'
        };

        await axios(req)
            .then(function (response) {
                resp = response;
                const ext = response.headers['content-type'].split("/")[1];
                console.log(" Ext " + ext);
                fs.writeFileSync(`./image/${filename}.${ext}`, response.data);

            })
            .catch(function (error) {
                console.log(error);
            });
        return resp;
    }

    // ##Paso 1
    async function getUrlArchivo(idMedia) {
        let resp = "";

        var req = {
            method: 'get',
            url: 'https://graph.facebook.com/v14.0/' + idMedia,
            headers: {
                'Authorization': 'Bearer ' + config.tokenMeta,
                'User-Agent': 'PostmanRuntime/7.29.0'
            },
        };

        await axios(req)
            .then(function (response) {
                resp = (response.data);

                // console.log("Result getURL "+JSON.stringify(response.data));
                // return resp;
            })
            .catch(function (error) {
                // console.log(error);
            });
        return resp;
    }

    const generarRandomString = (num) => {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result1 = '';
        const charactersLength = characters.length;
        for (let i = 0; i < num; i++) {
            result1 += characters.charAt(Math.floor(Math.random() * charactersLength));
        }

        return result1;
    }

    res.sendStatus(200);
}
