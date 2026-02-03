const env = process.env.NODE_ENV || 'development';

const config = {
    development: {
        token: "sypos",
        WABA_ID: "0000000000000000",
        host: 'localhost',
        user: 'root',
        password: '',
        port: '3306',
        database: 'app'
    },
    production: {
        token: "sypos"
    }

};

export default config[env];