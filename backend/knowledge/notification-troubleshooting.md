# SMS and email notification troubleshooting

## How alerts are sent

Alerts go by SMS through MSG91, by email through an SMTP mail server, or both, as chosen in Settings > Notifications. With only one method chosen, an alert that method definitively failed to send is sent once by the other method if it is set up, and the switch is recorded. The same alert is never sent twice on the same method, and a send is retried automatically only when the provider certainly never received it.

## Submitted is not delivered

Submitted means MSG91 accepted the request and returned a request id, or the mail server accepted the email. It does not mean the phone or inbox received it. Delivered is shown only when MSG91's delivery report says so; that needs the delivery webhook (a public https address in SHS_PUBLIC_BASE_URL and the webhook URL from Advanced Settings entered in the MSG91 panel). Email is never shown as delivered, because SMTP cannot report it.

## Notification service needs to be connected

This message means the MSG91 auth key and template ID, or the SMTP server and sender address, are not saved, or your phone number or email is missing. An administrator connects the service in Settings > Advanced Settings > Connect Service.

## MSG91 errors

An authentication failure means the MSG91 auth key is wrong; copy it again from the MSG91 panel. In India every SMS needs a DLT-approved template; a wrong or unapproved template ID makes MSG91 refuse the message, and operators drop SMS without a DLT template. The alert template must contain the variables ##name##, ##alert## and ##time##. A refused mobile number usually lacks the country code. An empty balance stops all SMS. If MSG91 IP security is on, add this computer's public IP address.

## Email errors

Rejected user name or password means the SMTP login is wrong; Gmail needs an app password. A refused recipient means the homeowner email address is wrong. A mail server that cannot be reached is retried automatically.
