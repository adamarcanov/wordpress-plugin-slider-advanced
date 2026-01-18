import { registerBlockType } from '@wordpress/blocks';
import { 
    useBlockProps, 
    useInnerBlocksProps,
    BlockContextProvider,
    __experimentalUseBlockPreview as useBlockPreview,
    store as blockEditorStore
} from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { useState, memo } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';

import { icoSliderElement } from '../../misc/icons.jsx'
import metadata from './block.json'


function SlideInnerBlocks({ style, blockContext }) {
    // FIX: Upewnij się, że opcje są puste lub zawierają layout, jeśli potrzebny
    const innerBlocksProps = useInnerBlocksProps(
        { 
            className: 'arcanov-slider__admin__slide',
            style: style
        },
        {}
    );
    
    return <div {...innerBlocksProps} />;
}

// Preview blok
function SlideBlockPreview({ blocks, blockContextId, isHidden, setActiveBlockContextId, style }) {
    const blockPreviewProps = useBlockPreview({
        blocks,
        props: {
            className: 'wp-block-post arcanov-slider__admin__slide',
            style: style
        },
    });

    const handleOnClick = () => {
        setActiveBlockContextId(blockContextId);
    };

    const previewStyle = {
        display: isHidden ? 'none' : undefined,
        cursor: 'pointer' // FIX: Dodano kursor dla UX
    };

    return (
        <div
            {...blockPreviewProps}
            tabIndex={0}
            role="button"
            onClick={handleOnClick}
            onKeyPress={handleOnClick}
            style={previewStyle}
        />
    );
}

const MemoizedSlideBlockPreview = memo(SlideBlockPreview);

registerBlockType(metadata.name, {
    icon: icoSliderElement,
    
    // UWAGA: Sprawdź w block.json czy nie masz providesContext: { postId: ... }. 
    // Jeśli tak, może to kolidować z dynamicznym kontekstem poniżej.

    // must be in block.json for dynamic context to work properly
    // usesContext: [ 
    //     'style',
    //     'queryId',
    //     'query',
    //     'displayLayout',
    //     'templateSlug',
    //     'previewPostType'
    // ],
    
    // providesContext: {
    //     'postId': 'postId',
    //     'postType': 'postType'
    // },
    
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
                
                if (perPage) queryArgs.per_page = perPage;
                if (author) queryArgs.author = author;
                if (search) queryArgs.search = search;
                if (exclude?.length) queryArgs.exclude = exclude;
                if (parents?.length) queryArgs.parent = parents;
                if (format?.length) queryArgs.format = format;
                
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

        // TRYB 1: Normalny slide (poza pętlą)
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({ className: 'arcanov-slider__admin__slide', style });
            const innerBlocksProps = useInnerBlocksProps({});
            return <div {...innerBlocksProps} {...blockProps} />;
        }

        // TRYB 2: Post Template
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        if (!posts) {
            return <div {...blockProps}><Spinner /></div>;
        }

        if (!posts.length) {
            return <div {...blockProps}><p>Brak wyników.</p></div>;
        }

        return (
            <div {...blockProps}>
                {posts.map((post) => {
                    // FIX: Tworzenie kontekstu
                    // Upewniamy się, że ID jest liczbą (czasem bywa stringiem w zależności od API)
                    const blockContext = {
                        postType: post.type,
                        postId: post.id,
                    };

                    // FIX: Logika aktywnego slajdu
                    // Jeśli żaden nie jest wybrany, wybierz pierwszy
                    const isActive = blockContext.postId === (activeBlockContextId || posts[0]?.id);

                    return (
                        <BlockContextProvider
                            key={post.id} // Klucz React musi być unikalny
                            value={blockContext}
                        >
                            {isActive ? (
                                <SlideInnerBlocks 
                                    style={style}
                                    blockContext={blockContext}
                                />
                            ) : (
                                <MemoizedSlideBlockPreview
                                    blocks={blocks}
                                    blockContextId={post.id}
                                    setActiveBlockContextId={setActiveBlockContextId}
                                    isHidden={false}
                                    style={style}
                                />
                            )}
                        </BlockContextProvider>
                    );
                })}
            </div>
        );
    },
    
    save({ attributes }) {
        const style = attributes.style ? JSON.parse(attributes.style) : {};
        const blockProps = useBlockProps.save({ className: "arcanov-slider__slide", style });
        const innerBlocksProps = useInnerBlocksProps.save({});
        return (
            <div {...blockProps}>
                <div {...innerBlocksProps} />
            </div>
        );
    }
})