<?php
/**
 * Render dla Arcanov Slider Element
 * Działa w 2 trybach: normalny slide LUB post template
 */

$query_id = $block->context['queryId'] ?? null;
$is_query_loop = !empty($query_id);

// Funkcja pomocnicza do konwersji camelCase -> kebab-case
if (!function_exists('arcanov_camel_to_kebab')) {
    function arcanov_camel_to_kebab($string) {
        return strtolower(preg_replace('/([a-z])([A-Z])/', '$1-$2', $string));
    }
}

// Style z atrybutów - POPRAWIONA KONWERSJA
$style_attr = isset($attributes['style']) ? json_decode($attributes['style'], true) : array();
$style_string = '';
if (!empty($style_attr)) {
    foreach ($style_attr as $property => $value) {
        // Konwertujemy camelCase na kebab-case
        $css_property = arcanov_camel_to_kebab($property);
        $style_string .= esc_attr($css_property) . ':' . esc_attr($value) . ';';
    }
}

// TRYB 1: Normalny slide (bez Query Loop)
if (!$is_query_loop) {
    $wrapper_attributes = get_block_wrapper_attributes(array(
        'class' => 'arcanov-slider__slide',
        'style' => $style_string
    ));
    
    echo '<div ' . $wrapper_attributes . '>';
    echo '<div>' . $content . '</div>';
    echo '</div>';
    return;
}

// TRYB 2: Post Template w Query Loop
$query = $block->context['query'] ?? array();

$query_args = array(
    'post_type' => $query['postType'] ?? 'post',
    'posts_per_page' => $query['perPage'] ?? 3,
    'offset' => $query['offset'] ?? 0,
    'order' => $query['order'] ?? 'DESC',
    'orderby' => $query['orderBy'] ?? 'date',
);

// Dodatkowe parametry
if (!empty($query['taxQuery'])) {
    $query_args['tax_query'] = $query['taxQuery'];
}

$loop = new WP_Query($query_args);

if (!$loop->have_posts()) {
    return '';
}

$output = '';

// Każdy post jako osobny slide
while ($loop->have_posts()) {
    $loop->the_post();
    
    $post_id = get_the_ID();
    $post_type = get_post_type();
    
    // Renderujemy inner blocks z kontekstem
    $inner_content = '';
    foreach ($block->inner_blocks as $inner_block) {
        $inner_block->context['postId'] = $post_id;
        $inner_block->context['postType'] = $post_type;
        
        $inner_content .= $inner_block->render();
    }
    
    // TWOJA ORYGINALNA STRUKTURA SLIDE
    $output .= sprintf(
        '<div class="arcanov-slider__slide" style="%s" data-post-id="%d"><div>%s</div></div>',
        esc_attr($style_string),
        $post_id,
        $inner_content
    );
}

wp_reset_postdata();

echo $output;