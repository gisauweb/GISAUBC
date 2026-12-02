import About from 'pages/about/About';
import Events from 'pages/events/Events';
import Gallery from 'pages/gallery/Gallery';
import WorkInProgress from 'pages/404/WorkInProgress';
import Home from 'pages/home/Home';
import Members from 'pages/members/Members';
import Partners from 'pages/partners/Partners';
import Rantangan from 'pages/rantangan/Rantangan';
import MemberForm from 'pages/members/MemberForm';

export const pages = [
	{
		name: 'Home',
		path: '/',
		hasLandingImage: true,
		element: <Home />,
	},
	{
		name: 'About',
		path: '/about',
		hasLandingImage: true,
		element: <About />,
	},
	{
		name: 'Events',
		path: '/events',
		hasLandingImage: true,
		element: <Events />,
	},
	{
		name: 'Rantangan',
		path: '/rantangan',
		hasLandingImage: true,
		element: <Rantangan />,
	},
	{
		name: 'Partners',
		path: '/partners',
		hasLandingImage: true,
		element: <Partners />,
	},
	{
		name: 'Gallery',
		path: '/gallery',
		hasLandingImage: true,
		element: <Gallery />,
	},
	// {
	// 	name: 'Games',
	// 	path: '/members-form',
	// 	hasLandingImage: false,
	// 	element: <MemberForm />,
	// },
];

export const button = [
	{
		name: 'Members',
		path: '/members',
		hasLandingImage: true,
		element: <Members />,
	},
];
