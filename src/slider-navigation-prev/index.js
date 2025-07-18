import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps, InspectorControls } from '@wordpress/block-editor';
import { PanelBody, SelectControl } from '@wordpress/components';  
import { __ } from '@wordpress/i18n';
import { select } from '@wordpress/data';

import { icoSliderNavigation } from '../../misc/icons.jsx'

import metadata from './block.json'

const scanSliders = (blocks, array) => {
    blocks.forEach( block => {
        // if got sliderId attribute add to array
        if ( block.attributes && block.attributes.sliderId && block.attributes.sliderId.length > 0 ) {
            array.push({ value: block.attributes.sliderId, label: block.attributes.sliderId })
        }
        // if has innerBlocks loop again
        if ( block.innerBlocks && block.innerBlocks.length > 0 ) {
            scanSliders( block.innerBlocks, array )
        }
    })

    return array
}

registerBlockType( metadata.name, {
    icon: icoSliderNavigation,

    attributes: {
        sliderList: {
            type: 'array',
            default: [ { value: __( 'None' ), label: __( 'None' ) } ]
        },
        bindedSlider: {
            type: 'string'
        },
    },
    
    edit(props) {
        const { attributes, setAttributes } = props
        const { sliderList, bindedSlider } = attributes
        const { getBlocks } = select( 'core/block-editor' );

        const blockProps = useBlockProps({ 
            className: 'arcanov-slider__admin__navigation' 
        });

        const innerBlocksProps = useInnerBlocksProps({}, {
            template: [
                ['core/paragraph', { 
                    content: __('← Previous'),
                    className: 'slider-nav-content'
                }]
            ],
            templateLock: false
        });

        // Sprawdź czy jest połączony ze sliderem
        const isConnected = bindedSlider && bindedSlider.toLowerCase() !== 'none';

        return (
            <>
                <InspectorControls>
                    <PanelBody
                        title={ __( 'Navigation Settings' ) }
                        initialOpen={ true }>

                        <SelectControl
                            label={ __( 'Bind navigation element to slider' ) }
                            help={ __( 'Select which slider this navigation controls' ) }
                            onFocus={ () => {
                                // Skanuj wszystkie bloki w poszukiwaniu sliderów
                                const sliderListUpg = scanSliders(getBlocks(), [])
                                sliderListUpg.unshift( { value: 'None', label: __('None') } )
                                setAttributes({ sliderList: sliderListUpg })
                            } }
                            value={ bindedSlider || 'None' }
                            options={ sliderList }
                            onChange={ val => {
                                setAttributes({ bindedSlider: val.toLowerCase() === 'none' ? null : val })
                            }}
                        />

                        { isConnected && (
                            <div style={{ 
                                marginTop: '10px', 
                                padding: '10px', 
                                background: '#ffe8e8', 
                                borderRadius: '4px',
                                fontSize: '12px',
                                border: '1px solid #d63638'
                            }}>
                                <strong>{ __( 'Connected to:' ) }</strong> { bindedSlider }<br />
                                <em>{ __( 'This button will move the slider to the previous slide.' ) }</em>
                            </div>
                        )}

                        { !isConnected && (
                            <div style={{ 
                                marginTop: '10px', 
                                padding: '10px', 
                                background: '#fff3cd', 
                                borderRadius: '4px',
                                fontSize: '12px',
                                border: '1px solid #ffc107'
                            }}>
                                <strong>⚠️ { __( 'Not connected' ) }</strong><br />
                                <em>{ __( 'This button needs to be connected to a slider to work.' ) }</em>
                            </div>
                        )}
                    </PanelBody>
                </InspectorControls>

                <div { ...blockProps }>
                    <div style={{ 
                        border: isConnected ? '2px dashed #d63638' : '2px dashed #dc3545', 
                        borderRadius: '4px', 
                        padding: '10px',
                        position: 'relative',
                        backgroundColor: isConnected ? 'transparent' : '#fff5f5'
                    }}>
                        <div style={{
                            position: 'absolute',
                            top: '-8px',
                            left: '10px',
                            background: isConnected ? '#d63638' : '#dc3545',
                            color: 'white',
                            padding: '2px 8px',
                            fontSize: '10px',
                            borderRadius: '2px'
                        }}>
                            { isConnected ? __( 'PREV BUTTON' ) : __( 'PREV BUTTON - NOT CONNECTED' ) }
                        </div>

                        {/* Pokazuj ostrzeżenie gdy nie jest połączony */}
                        { !isConnected && (
                            <div style={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                background: 'rgba(220, 53, 69, 0.9)',
                                color: 'white',
                                padding: '8px 12px',
                                borderRadius: '4px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                zIndex: 10,
                                textAlign: 'center',
                                whiteSpace: 'nowrap'
                            }}>
                                ⚠️ { __( 'Connect to slider' ) }
                            </div>
                        )}

                        <div { ...innerBlocksProps } style={{ 
                            opacity: isConnected ? 1 : 0.6 
                        }} />
                    </div>
                </div>
            </>
        )
    },
    save({ attributes }) {
        const { bindedSlider } = attributes

        const blockProps = useBlockProps.save({
            className: "arcanov-slider__navigation--prev",
            'for-slider': bindedSlider
        });

        const innerBlocksProps = useInnerBlocksProps.save({});

        return (
            <div { ...blockProps }>
                <div { ...innerBlocksProps } />
            </div>
        )
    }
} )