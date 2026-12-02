import { useLayoutEffect, useRef } from "react";

const useRunAfterUpdate = () => {
	const handlersRef = useRef<(() => void)[]>([]);
	useLayoutEffect(() => {
		handlersRef.current.forEach((handler) => handler());
		handlersRef.current = [];
	});
	return (handler: () => void) => {
		handlersRef.current.push(handler);
	};
};
export default useRunAfterUpdate;
