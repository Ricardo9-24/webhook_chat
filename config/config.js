const env = process.env.NODE_ENV || 'development';

const config = {
    development: {
        tokenMeta: "sypos123#",
        WABA_ID: "1215630537048035",
        host: 'localhost',
        user: 'root',
        password: 'FloreS.2025#',
        port: '3306',
        database: 'ezcontac_app'
    },
    production: {
        tokenMeta: "sypos1234#"
    }

};

export default config[env];