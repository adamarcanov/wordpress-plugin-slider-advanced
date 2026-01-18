// index.js
import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps, BlockContextProvider } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import { Spinner } from '@wordpress/components';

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
    
    usesContext: [ 
        'style',           // own context
        'queryId',         // from Query Loop
        'query'            // from Query Loop
    ],
    
    // conveying postId and postType to children
    providesContext: {
        'postId': 'postId',
        'postType': 'postType'
    },
    
    edit(props) {
        const { attributes, setAttributes, context, clientId } = props;
        const { query, queryId } = context;
        
        // check if we are in Query Loop
        const isInQueryLoop = !!queryId;
        
        // if we are in Query Loop, fetch posts
        const { posts, blocks } = useSelect(
            ( select ) => {
                if (!isInQueryLoop) {
                    return { posts: null, blocks: select('core/block-editor').getBlocks(clientId) };
                }
                
                const { getEntityRecords } = select('core');
                const { getBlocks } = select('core/block-editor');
                
                const queryArgs = {
                    per_page: query?.perPage || 3,
                    offset: query?.offset || 0,
                    order: query?.order || 'desc',
                    orderby: query?.orderBy || 'date',
                    ...query
                };

                const postType = query?.postType || 'post';
                
                return {
                    posts: getEntityRecords('postType', postType, queryArgs),
                    blocks: getBlocks(clientId)
                };
            },
            [ query, queryId, isInQueryLoop, clientId ]
        );

        const contextStyle = context.style ? JSON.parse( context.style ) : {};
        const style = attributes.style ? JSON.parse( attributes.style ) : {};
        const areStylesEqual = Object.keys(contextStyle).every(key => contextStyle[key] === style[key]);

        if ( context.style && !areStylesEqual ) {
            setAttributes({ style: context.style });
        }

        // Normal slide (no Query Loop)
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({
                className: 'arcanov-slider__admin__slide', 
                style
            });

            const innerBlocksProps = useInnerBlocksProps({});

            return (
                <div { ...innerBlocksProps } { ...blockProps } />
            );
        }

        // Post Template mode (in Query Loop)
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        const innerBlocksProps = useInnerBlocksProps(
            { className: 'arcanov-slider__admin__template' },
            {}
        );

        // Loading
        if (!posts) {
            return (
                <div { ...blockProps }>
                    <Spinner />
                </div>
            );
        }

        // Placeholder
        if (!blocks?.length) {
            return (
                <div { ...blockProps }>
                    <div style={{
                        padding: '20px',
                        background: '#f0f0f0',
                        border: '2px dashed #ccc',
                        textAlign: 'center'
                    }}>
                        <strong>🔄 Query Loop Mode</strong><br/>
                        <small>Wykryto {posts.length} postów - dodaj bloki aby je wyświetlić</small>
                    </div>
                    <div { ...innerBlocksProps } />
                </div>
            );
        }

        return (
            <div { ...blockProps }>
                { posts.map((post) => (
                    <BlockContextProvider
                        key={post.id}
                        value={{
                            postId: post.id,
                            postType: post.type,
                        }}
                    >
                        <div 
                            className="arcanov-slider__admin__slide"
                            style={style}
                            data-post-id={post.id}
                        >
                            <div style={{
                                fontSize: '9px',
                                opacity: 0.5,
                                padding: '4px 8px',
                                background: '#2271b1',
                                color: 'white',
                                marginBottom: '8px'
                            }}>
                                Post #{post.id}: {post.title?.rendered || 'Untitled'}
                            </div>
                            {/* Renderujemy inner blocks z kontekstem tego posta */}
                            { blocks.map((block) => (
                                <wp.element.RawHTML key={block.clientId}>
                                    {wp.blocks.serialize([block])}
                                </wp.element.RawHTML>
                            ))}
                        </div>
                    </BlockContextProvider>
                ))}
            </div>
        );
    },
    
    save({ attributes }) {
        const style = attributes.style ? JSON.parse( attributes.style ) : {};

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