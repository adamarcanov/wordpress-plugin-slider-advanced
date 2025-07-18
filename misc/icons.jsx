import { Path, SVG, View, G, Rect, Defs } from '@wordpress/primitives';

const icoSlider = ( 
    <SVG version="1.1" xmlns="http://www.w3.org/2000/SVG" x="0px" y="0px" width="20px" height="20px" viewBox="0 0 20 20" enable-background="new 0 0 20 20">
        <G>
            <Defs>
                <Rect id="SVGID_1_" width="20" height="20"/>
            </Defs>
            <G clip-path="url(#SVGID_2_)">
                <Rect x="-2.188" y="1.901" fill="#231F20" width="14.668" height="16.197"/>
                <Rect x="14.27" y="1.901" fill="#231F20" width="14.668" height="16.197"/>
            </G>
        </G>
        <Path fill="#FFFFFF" d="M3.136,7.72l0.539,0.533l-1.771,1.748l1.771,1.746L3.136,12.28l-2.311-2.279L3.136,7.72z"/>
        <Path fill="#FFFFFF" d="M16.887,12.28l-0.539-0.533l1.771-1.748l-1.771-1.746l0.539-0.533l2.311,2.279L16.887,12.28z"/>
    </SVG>
)

const icoSliderElement = (
    <SVG version="1.1" xmlns="http://www.w3.org/2000/SVG" x="0px" y="0px" width="20px" height="20px" viewBox="0 0 20 20" enable-background="new 0 0 20 20">
        <Rect y="1.901" fill="#231F20" width="20" height="16.197"/>
        <Path fill="#FFFFFF" d="M3.136,7.72l0.539,0.533l-1.771,1.748l1.771,1.746L3.136,12.28l-2.311-2.279L3.136,7.72z"/>
        <Path fill="#FFFFFF" d="M16.887,12.28l-0.539-0.533l1.771-1.748l-1.771-1.746l0.539-0.533l2.311,2.279L16.887,12.28z"/>
    </SVG>
)

const icoSliderNavigation = (
    <SVG version="1.1" xmlns="http://www.w3.org/2000/SVG" x="0px" y="0px" width="20px" height="20px" viewBox="0 0 20 20" enable-background="new 0 0 20 20">
        <G transform="matrix(1,0,0,0.64185663,-0.12358605,0.42327758)" stroke-width="1.24819">
            <Defs>
                <Rect width="20" height="20" x="0" y="0" />
            </Defs>

            <G stroke-width="1.24819">
                <Rect
                    x="-2.188"
                    y="1.901"
                    fill="#231f20"
                    width="14.668"
                    height="16.197001"
                    stroke-width="1.55798"
                />
                <Rect
                    x="14.27"
                    y="1.901"
                    fill="#231f20"
                    width="14.668"
                    height="16.197001"
                    stroke-width="1.55798"
                />
            </G>
        </G>
        <Path fill="#000000" d="m 3.3627683,14.38255 0.539,0.533 -1.771,1.748 1.771,1.746 -0.539,0.533 -2.311,-2.279 z" />
        <Path fill="#000000" d="m 17.113768,18.94255 -0.539,-0.533 1.771,-1.748 -1.771,-1.746 0.539,-0.533 2.311,2.279 z" />
     </SVG>
)

export {
    icoSlider,
    icoSliderElement,
    icoSliderNavigation
}