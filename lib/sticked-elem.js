import { 
    addEventListener, 
    getSTP
} from './uf-functions.js';


const { assign } = Object

import ProjectData from '~/src/active-project-data.js'
const { config } = ProjectData

const stickedElem = props => {
	if (!props.element) return

	const defaults = {
		element: false,
		detect_height_by_child: false,
		border: false,
		topbar: false,
		subbar: false,
		wpbar: false,
		mediaBreakTreshold: config.media.defaults.horizontal.value,
		addTopSpace: 0
	}

	props = assign(defaults, props)
	const { element, detect_height_by_child, border, topbar, subbar, wpbar, mediaBreakTreshold, addTopSpace } = props

	const runEvents = () => {
		const topbarHeight = topbar && window.getComputedStyle(topbar).position.toLowerCase() === 'fixed' && topbar.offsetHeight || 0
		const subbarHeight = subbar && subbar.offsetHeight || 0
		const wpbarHeight = wpbar && wpbar.offsetHeight || 0

		const topSpace = topbarHeight + subbarHeight + wpbarHeight + addTopSpace

		if (!element.parentNode.querySelector('.stickyalias')) {
			var DIV = document.createElement('div');
			DIV.setAttribute('class', 'stickyalias');
			element.insAfter(DIV);
		}

		const ALIAS = element.parentNode.querySelector('.stickyalias')
		const elementHeight = element.offsetHeight
		const _window_h = window.innerHeight

		ALIAS.style.zIndex = '-1';
		ALIAS.style.position = 'relative';
		ALIAS.style.height = elementHeight + 'px';

		if (border) {
			if (detect_height_by_child) {
				element.style.height = element.children[0].offsetHeight + 'px';
				if (element.children[0].offsetHeight >= _window_h) {
					element.style.height = _window_h + 'px';
				}
			}

			const topDetect = getSTP() >= ALIAS.offset().top - topSpace;
			const botDetect = border.offset().top + border.offsetHeight - elementHeight - topSpace <= getSTP();

			if (elementHeight + 100 < border.offsetHeight) {
				if (!botDetect) { // detecting bottom
					if (
						topDetect &&
						window.innerWidth > mediaBreakTreshold
					) {
						element.style.position = 'fixed';
						element.style.zIndex = 150;
						element.style.top = topSpace + 'px';
						element.style.width = ALIAS.offsetWidth + 'px';

						ALIAS.style.marginTop = 0;

					} else if (!topDetect) { // if item is changing height, and beacome higher than window - keep it sticked and reset when is scrolled over top
						element.style.position = 'relative';
						element.style.top = 0;
						element.style.width = '';
						ALIAS.style.marginTop = -elementHeight + 'px';
					}
				} else if (
					window.innerWidth > mediaBreakTreshold
				) {
					element.style.position = 'absolute';
					element.style.top = border.offsetHeight - elementHeight + 'px';
				}

				if (window.innerWidth <= mediaBreakTreshold) {
					element.style.position = 'relative';
					element.style.top = 0;
					element.style.width = '';
					ALIAS.style.marginTop = -elementHeight + 'px';
				}
			} else {
				element.style.position = 'relative';
				element.style.top = 0;
				element.style.width = '';
				ALIAS.style.marginTop = -elementHeight + 'px';
			}

			return
		}

		
		const alias_top = ALIAS.offset().top - topSpace;

		if (getSTP() >= alias_top) {
			element.style.position = 'fixed';
			element.style.zIndex = 150;
			ALIAS.style.marginTop = 0;
			element.style.top = topSpace + 'px'
		} else {
			element.style.position = 'relative';
			element.style.top = 0;
			ALIAS.style.marginTop = -elementHeight + 'px';
		}
	}

	addEventListener(window, 'load', runEvents, false)
	addEventListener(window, 'scroll', runEvents, false)
	addEventListener(window, 'resize', runEvents, false)
}

export default stickedElem