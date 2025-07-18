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

                        { bindedSlider && (
                            <div style={{ 
                                marginTop: '10px', 
                                padding: '10px', 
                                background: '#f0f0f0', 
                                borderRadius: '4px',
                                fontSize: '12px'
                            }}>
                                <strong>{ __( 'Connected to:' ) }</strong> { bindedSlider }<br />
                                <em>{ __( 'This button will move the slider to the previous slide.' ) }</em>
                            </div>
                        )}
                    </PanelBody>
                </InspectorControls>

                <div { ...blockProps }>
                    <div style={{ 
                        border: '2px dashed #d63638', 
                        borderRadius: '4px', 
                        padding: '10px',
                        position: 'relative'
                    }}>
                        <div style={{
                            position: 'absolute',
                            top: '-8px',
                            left: '10px',
                            background: '#d63638',
                            color: 'white',
                            padding: '2px 8px',
                            fontSize: '10px',
                            borderRadius: '2px'
                        }}>
                            { __( 'PREV BUTTON' ) }
                        </div>
                        <div { ...innerBlocksProps } />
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