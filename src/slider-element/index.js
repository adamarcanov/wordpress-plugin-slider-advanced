// index.js
import { registerBlockType } from '@wordpress/blocks';
import { 
    useBlockProps, 
    useInnerBlocksProps,
    BlockContextProvider,
    __experimentalUseBlockPreview as useBlockPreview
} from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { useState, memo } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { store as blockEditorStore } from '@wordpress/block-editor';

import { icoSliderElement } from '../../misc/icons.jsx'
import metadata from './block.json'

// Edytowalny szablon dla aktywnego posta
function SlideInnerBlocks({ style }) {
    const innerBlocksProps = useInnerBlocksProps({}, {});
    return <div className="arcanov-slider__admin__slide" style={style} {...innerBlocksProps} />;
}

// Preview dla nieaktywnych postów
function SlideBlockPreview({ blocks, blockContextId, style, isHidden, setActiveBlockContextId }) {
    const blockPreviewProps = useBlockPreview({
        blocks,
        props: {}
    });

    const handleOnClick = () => {
        setActiveBlockContextId(blockContextId);
    };

    const previewStyle = {
        display: isHidden ? 'none' : undefined,
        ...style
    };

    return (
        <div
            {...blockPreviewProps}
            className="arcanov-slider__admin__slide"
            tabIndex={0}
            role="button"
            onClick={handleOnClick}
            onKeyPress={handleOnClick}
            style={previewStyle}
        />
    );
}

const MemoizedSlideBlockPreview = memo(SlideBlockPreview);

registerBlockType( metadata.name, {
    icon: icoSliderElement,

    attributes: {
        style: {
            type: 'string',
            default: '{}'
        }
    },
    
    usesContext: [ 
        'style',
        'queryId',
        'query',
        'displayLayout',
        'templateSlug',
        'previewPostType'
    ],
    
    providesContext: {
        'postId': 'postId',
        'postType': 'postType'
    },
    
    edit(props) {
        const { 
            attributes, 
            setAttributes, 
            context,
            clientId 
        } = props;
        
        const { 
            query = {},
            queryId,
            previewPostType
        } = context;
        
        const [activeBlockContextId, setActiveBlockContextId] = useState();
        
        const isInQueryLoop = !!queryId;
        
        // Pobieramy posty i bloki - DOKŁADNIE JAK W POST-TEMPLATE
        const { posts, blocks } = useSelect(
            (select) => {
                if (!isInQueryLoop) {
                    return { posts: null, blocks: [] };
                }
                
                const { getEntityRecords } = select(coreStore);
                const { getBlocks } = select(blockEditorStore);
                
                const {
                    perPage,
                    offset = 0,
                    postType,
                    order,
                    orderBy,
                    author,
                    search,
                    exclude,
                    sticky,
                    inherit,
                    taxQuery,
                    parents,
                    format,
                    ...restQueryArgs
                } = query;
                
                const queryArgs = {
                    offset: offset || 0,
                    order,
                    orderby: orderBy,
                };
                
                if (perPage) {
                    queryArgs.per_page = perPage;
                }
                if (author) {
                    queryArgs.author = author;
                }
                if (search) {
                    queryArgs.search = search;
                }
                if (exclude?.length) {
                    queryArgs.exclude = exclude;
                }
                if (parents?.length) {
                    queryArgs.parent = parents;
                }
                if (format?.length) {
                    queryArgs.format = format;
                }
                
                const usedPostType = previewPostType || postType || 'post';
                
                return {
                    posts: getEntityRecords('postType', usedPostType, {
                        ...queryArgs,
                        ...restQueryArgs,
                    }),
                    blocks: getBlocks(clientId),
                };
            },
            [query, queryId, isInQueryLoop, clientId, previewPostType]
        );

        // Logika stylów
        const contextStyle = context.style ? JSON.parse(context.style) : {};
        const style = attributes.style ? JSON.parse(attributes.style) : {};
        const areStylesEqual = Object.keys(contextStyle).every(key => contextStyle[key] === style[key]);

        if (context.style && !areStylesEqual) {
            setAttributes({ style: context.style });
        }

        // TRYB 1: Normalny slide (bez Query Loop)
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({
                className: 'arcanov-slider__admin__slide', 
                style
            });

            const innerBlocksProps = useInnerBlocksProps({});

            return (
                <div {...innerBlocksProps} {...blockProps} />
            );
        }

        // TRYB 2: Post Template mode
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        if (!posts) {
            return (
                <div {...blockProps}>
                    <Spinner />
                </div>
            );
        }

        if (!posts.length) {
            return (
                <div {...blockProps}>
                    <p>Brak wyników.</p>
                </div>
            );
        }

        // Tworzymy konteksty dla każdego posta
        const blockContexts = posts.map((post) => ({
            postType: post.type,
            postId: post.id,
        }));

        // NAJPROSTSZE - wszystkie posty jako preview
        return (
            <div {...blockProps}>
                {/* Ukryty edytowalny szablon */}
                <div style={{ display: 'none' }}>
                    <SlideInnerBlocks style={style} />
                </div>
                
                {/* Wszystkie posty jako preview */}
                {blockContexts && blockContexts.map((blockContext) => (
                    <BlockContextProvider
                        key={blockContext.postId}
                        value={blockContext}
                    >
                        <MemoizedSlideBlockPreview
                            blocks={blocks}
                            blockContextId={blockContext.postId}
                            style={style}
                            setActiveBlockContextId={setActiveBlockContextId}
                            isHidden={false}
                        />
                    </BlockContextProvider>
                ))}
            </div>
        );
    },
    
    save({ attributes }) {
        const style = attributes.style ? JSON.parse(attributes.style) : {};

        const blockProps = useBlockProps.save({
            className: "arcanov-slider__slide", 
            style: style
        });

        const innerBlocksProps = useInnerBlocksProps.save({});

        return (
            <div {...blockProps}>
                <div {...innerBlocksProps} />
            </div>
        )
    }
})