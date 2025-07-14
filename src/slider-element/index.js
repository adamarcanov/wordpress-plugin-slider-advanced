import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';

import { icoSliderElement } from '../../lib/icons.jsx'

import { name } from './block.json'

registerBlockType( name, {
    icon: icoSliderElement,

    attributes: {
        style: {
            type: 'string',
            default: '{}'
        }
    },
    
    parent: [ 'offactory/slider' ],

    usesContext: ['style'],
    
    edit(props) {
        const { attributes, setAttributes, context } = props

        const style = JSON.parse( attributes.style )

        const blockProps = useBlockProps({ 
            className: 'off-slider__admin__slide', 
            style 
        });

        const innerBlocksProps = useInnerBlocksProps({}, {
            renderAppender: () => null // Usuwamy domyślny appender
        });

        return (
            <div { ...blockProps }>
                <div { ...innerBlocksProps } />
                {/* Dodajemy własny przycisk dodawania bloków */}
                <div style={{ 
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
                </div>
            </div>
        )
    },
    save({ attributes }) {
        const style = JSON.parse( attributes.style )

        const blockProps = useBlockProps.save({
            className: "off-slider__slide", 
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