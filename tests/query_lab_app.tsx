import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { QueryLabPage } from "../src/showcase/query_lab/view";
import { useClientForProcess, response, type HttpRequest, type HttpService } from "../src/services/http";

/** Stands in for the network: the JSON and UUID endpoints answer, the status one fails, the UUID one drops. */
class FakeHttp implements HttpService {
  send(request: HttpRequest) {
    if (request.url === "https://httpbin.org/json") {
      return Promise.resolve(response(200, '{"slideshow":{"author":"Yours Truly","title":"Sample"}}'));
    }
    if (request.url === "https://httpbin.org/uuid") {
      return Promise.reject(Object.assign(new Error("The request could not be made"), { code: "network" }));
    }
    return Promise.resolve(response(500, ""));
  }
}

useClientForProcess(new FakeHttp());

function App(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <QueryLabPage />
    </View>
  );
}

mount(App);
