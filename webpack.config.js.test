const TerserPlugin = require('terser-webpack-plugin');
const path = require('path');

module.exports = {
    mode: 'production',
    entry: './src/slider/front-script.js',
    output: {
        path: path.resolve(__dirname, 'build/slider'),
        filename: 'front-script.js',
    },
    optimization: {
        minimize: true,
        minimizer: [
            new TerserPlugin({
                terserOptions: {
                    compress: {
                        drop_console: true,        // Usuń console.log
                        drop_debugger: true,       // Usuń debugger
                        pure_funcs: ['console.log', 'console.warn'], // Usuń konkretne funkcje
                        passes: 3,                 // Wielokrotne przejścia optymalizacji
                        unsafe: true,              // Agresywna optymalizacja
                        unsafe_comps: true,
                        unsafe_math: true,
                        unsafe_proto: true,
                        unsafe_regexp: true,
                        inline: true,
                        dead_code: true
                    },
                    mangle: {
                        // Skracaj nazwy zmiennych/funkcji
                        toplevel: true,            // Mangle wszystko na najwyższym poziomie
                        eval: true,
                        keep_fnames: false,        // Nie zachowuj nazw funkcji
                        safari10: false,
                        
                        // Zmień nazwy właściwości klas na krótkie
                        properties: {
                            // UWAGA: To może złamać publiczne API!
                            regex: /^[a-zA-Z_$][a-zA-Z0-9_$]*$/,
                            reserved: [
                                // Zachowaj kluczowe metody/właściwości
                                'container', 'track', 'addEventListener', 'querySelector',
                                'style', 'transform', 'innerHTML', 'appendChild',
                                'removeChild', 'classList', 'getAttribute', 'setAttribute',
                                'clientX', 'clientY', 'touches', 'preventDefault',
                                'stopPropagation', 'target', 'type', 'key',
                                
                                // Zachowaj publiczne API twojej klasy
                                'nextSlide', 'prevSlide', 'startAutoSlideshow', 
                                'stopAutoSlideshow', 'setDirection', 'debugState',
                                
                                // Zachowaj właściwości używane z zewnątrz
                                'arcanovSliders', 'arcanovSliderAPI'
                            ]
                        }
                    },
                    format: {
                        comments: false,           // Usuń wszystkie komentarze
                        ascii_only: true,
                        beautify: false,
                        shorthand: true
                    }
                },
                extractComments: false,        // Nie wyciągaj komentarzy do osobnego pliku
            })
        ]
    }
};