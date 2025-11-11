import mysql from 'mysql2';
import config from '../config/config.js';

const connection = mysql.createConnection({
    host: config.host,
    user: config.user,
    password: config.password,
    port: config.port,
    database: config.database
})

connection.connect((error) => {
    if (error) {

        console.log("error in conection");
        return;
    }
    console.log("Base de datos conectada correctamente");
})

export default connection;
