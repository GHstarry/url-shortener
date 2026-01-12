// base62 encoding approach using auto-incrementing ids
const { lazy } = require("react");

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
        num = num * base + ALPHABET.indexOf(char);
    }
    return num;
}

module.exports = { encode, decode, ALPHABET };
