// base62 encoding approach using auto-incrementing ids
const crypto = require('crypto');

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = ALPHABET.length; // 62

// encode a number to base62 string; example: 12345 -> 3D7

function encode(num){
    if(num === 0) return ALPHABET[0];

    let encoded = '';
    while(num > 0){
        encoded = ALPHABET[num % BASE] + encoded;
        num = Math.floor(num / BASE);
    }
    return encoded;
};

// decode a base62 string to number
function decode(str){
    let num = 0;
    for(const char of str){
        num = num * BASE + ALPHABET.indexOf(char);
    }
    return num;
}

// generate a random base62 code (used for new short links)
function randomCode(length = 7){
    let code = '';
    for(let i = 0; i < length; i++){
        code += ALPHABET[crypto.randomInt(BASE)];
    }
    return code;
}

module.exports = { encode, decode, randomCode, ALPHABET };
