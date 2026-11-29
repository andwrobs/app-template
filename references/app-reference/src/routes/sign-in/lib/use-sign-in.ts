import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { safeReturnTo } from "~/lib/session/sign-in-redirect";
import { getSessionService } from "~/services";

/** Owns sign-in submission and the return navigation. */
export function useSignIn() {
	const [search] = useSearchParams();
	const signIn = useMutation({
		mutationFn: getSessionService().signIn,
		// A page load, so the app starts clean for whoever just signed in.
		onSuccess: () => window.location.assign(safeReturnTo(search.get("returnTo"))),
	});
	function submit(form: FormData) {
		signIn.mutate({
			email: String(form.get("email")),
			password: String(form.get("password")),
		});
	}
	return { submit, isPending: signIn.isPending, isError: signIn.isError };
}
