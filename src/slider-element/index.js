import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';

import { icoSliderElement } from '../../misc/icons.jsx'

import metadata from './block.json'

registerBlockType( metadata.name, {
    icon: icoSliderElement,

    attributes: {
        style: {
            type: 'string',
            default: '{}'
        }
    },
    
    // parent: [ 'arcanov/slider' ],

    usesContext: ['style'],
    
    edit(props) {
        const { attributes, setAttributes, context } = props
        
        // console.log('Slider Element Context Style:', context.style);
        // console.log('Attributes Style:', attributes.style);

        const contextStyle = JSON.parse( context.style );
        const style = JSON.parse( attributes.style )

        const areStylesEqual = Object.keys(contextStyle).every(key => contextStyle[key] === style[key]);
        // console.log('Are contextStyle and style equal:', areStylesEqual);

        if ( !areStylesEqual ) setAttributes({ style: context.style });

        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slide', 
            style 
        });

        const innerBlocksProps = useInnerBlocksProps({}, {
            // renderAppender: () => null // Usuwamy domyślny appender
        });

        return (
            <div { ...innerBlocksProps } { ...blockProps }>
                {/* Dodajemy własny przycisk dodawania bloków */}
                {/* <div style={{ 
                    padding: '10px', 
                    textAlign: 'center',
                    // borderTop: '1px dashed #ddd',
                    marginTop: '10px'
                }}>
                    <button
                        type="button"
                        className="components-button is-secondary is-small"
                        onClick={() => {
                            const { insertBlock } = wp.data.dispatch('core/block-editor');
                            const { createBlock } = wp.blocks;
                            
                            // Znajdź clientId tego bloku
                            const { getSelectedBlock } = wp.data.select('core/block-editor');
                            const selectedBlock = getSelectedBlock();
                            
                            if (selectedBlock) {
                                const newBlock = createBlock('core/paragraph', {
                                    content: __('Add your content here...')
                                });
                                insertBlock(newBlock, undefined, selectedBlock.clientId);
                            }
                        }}
                    >
                        { __( 'Add Content' ) }
                    </button>
                </div> */}
            </div>
        )
    },
    save({ attributes }) {
        const style = JSON.parse( attributes.style )

        const blockProps = useBlockProps.save({
            className: "arcanov-slider__slide", 
            style: style
        });

        const innerBlocksProps = useInnerBlocksProps.save({});

        return (
            <div { ...blockProps }>
                <div { ...innerBlocksProps } />
            </div>
        )
    }
} )